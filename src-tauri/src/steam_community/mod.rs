//! Steam Community session cookies (`sid`/`sls`/`sma`) and the HTTP-client/cookie-header plumbing
//! shared by every feature that authenticates against `steamcommunity.com` via cookie auth rather
//! than either sign-in backend's own session. `card_farming` (badge/gamecards pages) was this
//! module's original home; `inventory` (inventory/market pages) needs the exact same cookies and
//! the exact same acquire-or-derive-or-manual resolution flow (see [`session`]'s doc comment), so
//! this was extracted to the crate level once `inventory` became a second real consumer.

pub(crate) mod badge_pages;
pub mod commands;
pub mod credentials;
pub mod session;

use std::sync::Arc;

use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, ACCEPT_LANGUAGE, USER_AGENT};
use reqwest::{Client, ClientBuilder};
use serde::{Deserialize, Serialize};

const STEAM_USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/// Steam Community session cookies - either pasted manually by the user (the free-tier path),
/// extracted from a hidden login webview ([`session::acquire`]), or derived from an agent-mode
/// account's live daemon session ([`session::derive_from_agent_session`]). `sma` mirrors `main`'s
/// optional `steamMachineAuth{steamId}` cookie (only set for accounts with a pending Steam Guard
/// machine confirmation).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SteamCookies {
    pub sid: String,
    pub sls: String,
    pub sma: Option<String>,
}

/// A plain `reqwest` client with the header set `steamcommunity.com` expects from a real browser -
/// shared by every cookie-authenticated scrape/action (`card_farming::scraper`,
/// `inventory::scraper`), since the session-acquisition webview's own cookie jar isn't usable here
/// (a plain `reqwest` client authenticates via the literal cookie *values* instead - see
/// `session`'s doc comment).
pub fn steam_client() -> reqwest::Result<Client> {
    steam_client_builder().build()
}

/// A client for signed-in pages that redirect, holding `cookie_header`'s cookies in a jar instead
/// of needing a `Cookie` header on each request.
///
/// Steam sends some pages (the inventory page, for one) through `/market/eligibilitycheck/`, which
/// sets a `webTradeEligibility` cookie and redirects back. A fixed `Cookie` header never returns
/// that cookie, so the two pages redirect to each other until the redirect limit.
pub fn steam_session_client(cookie_header: &str) -> reqwest::Result<Client> {
    steam_session_client_builder(cookie_header)
        .https_only(true)
        .build()
}

fn steam_session_client_builder(cookie_header: &str) -> ClientBuilder {
    let jar = Arc::new(reqwest::cookie::Jar::default());
    let community_url =
        reqwest::Url::parse("https://steamcommunity.com/").expect("static URL is always valid");
    for cookie in cookie_header.split(';') {
        jar.add_cookie_str(&format!("{}; Secure", cookie.trim()), &community_url);
    }
    steam_client_builder().cookie_provider(jar)
}

fn steam_client_builder() -> ClientBuilder {
    let mut headers = HeaderMap::new();
    headers.insert(USER_AGENT, HeaderValue::from_static(STEAM_USER_AGENT));
    headers.insert(
        ACCEPT,
        HeaderValue::from_static("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"),
    );
    headers.insert(ACCEPT_LANGUAGE, HeaderValue::from_static("en-US,en;q=0.9"));

    Client::builder().default_headers(headers)
}

/// Builds the `Cookie` header value Steam Community expects.
///
/// Deliberately never sends a `steamparental` cookie. The pre-rewrite app sent the `sma` value
/// under that name too (one shared "steamParental/steamMachineAuth" field), so pasting a Family
/// View unlock cookie there got past Steam's PIN gate. That path was dropped on purpose: a
/// Gamer-tier agent-mode account can't paste cookies at all, so the one fix that works for every
/// mode and tier is "disable Family View" (`AppError::FamilyViewRestricted`'s message). Don't
/// reintroduce it without a way to supply it for every account type.
pub fn cookie_header(steam_id: &str, cookies: &SteamCookies) -> String {
    match &cookies.sma {
        Some(sma) => format!(
            "sessionid={}; steamLoginSecure={}; steamMachineAuth{}={}",
            cookies.sid, cookies.sls, steam_id, sma
        ),
        None => format!(
            "sessionid={}; steamLoginSecure={}",
            cookies.sid, cookies.sls
        ),
    }
}

#[cfg(test)]
mod tests {
    use std::io::{Read, Write};

    use super::*;

    fn cookies(sma: Option<&str>) -> SteamCookies {
        SteamCookies {
            sid: "sid".to_string(),
            sls: "sls".to_string(),
            sma: sma.map(str::to_string),
        }
    }

    #[test]
    fn sends_machine_auth_under_its_own_name_only() {
        assert_eq!(
            cookie_header("765", &cookies(Some("sma"))),
            "sessionid=sid; steamLoginSecure=sls; steamMachineAuth765=sma"
        );
    }

    /// See `cookie_header`'s doc comment for why Family View unlocking was dropped on purpose.
    #[test]
    fn never_sends_a_steamparental_cookie() {
        assert!(!cookie_header("765", &cookies(Some("sma"))).contains("steamparental"));
        assert!(!cookie_header("765", &cookies(None)).contains("steamparental"));
    }

    /// Stands in for Steam's inventory page, which redirects through the eligibility check until
    /// the cookie that check sets is sent back.
    #[tokio::test]
    async fn session_client_gets_past_the_eligibility_check() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let address = listener.local_addr().unwrap();
        let server = std::thread::spawn(move || {
            for step in 0..3 {
                let (mut stream, _) = listener.accept().unwrap();
                stream
                    .set_read_timeout(Some(std::time::Duration::from_secs(5)))
                    .unwrap();
                let mut request = Vec::new();
                let mut byte = [0];
                while !request.ends_with(b"\r\n\r\n") {
                    stream.read_exact(&mut byte).unwrap();
                    request.push(byte[0]);
                }
                let request = String::from_utf8(request).unwrap();
                // Secure cookies must stay off this plain HTTP fixture.
                assert!(!request.contains("test-login"));
                let head = match step {
                    0 => "302 Found\r\nLocation: /market/eligibilitycheck/",
                    1 => {
                        assert!(request.starts_with("GET /market/eligibilitycheck/ "));
                        "302 Found\r\nLocation: /inventory/\r\nSet-Cookie: webTradeEligibility=ok; Path=/"
                    }
                    _ => {
                        assert!(request.starts_with("GET /inventory/ "));
                        assert!(request.contains("webTradeEligibility=ok"));
                        "200 OK"
                    }
                };
                write!(
                    stream,
                    "HTTP/1.1 {head}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
                )
                .unwrap();
            }
        });

        let client = steam_session_client_builder("sessionid=sid; steamLoginSecure=test-login")
            .no_proxy()
            .resolve("steamcommunity.com", address)
            .build()
            .unwrap();
        let response = client
            .get(format!(
                "http://steamcommunity.com:{}/inventory/",
                address.port()
            ))
            .send()
            .await
            .unwrap();
        assert!(response.status().is_success());
        server.join().unwrap();
    }
}
