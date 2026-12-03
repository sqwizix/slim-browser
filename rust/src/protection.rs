use crate::{Event, engine, model, privacy::PrivacySettings};
use adblock::{
    Engine,
    lists::{FilterSet, ParseOptions},
    request::Request,
};
use anyhow::Result;
use serde_json::Value;
use std::{
    cell::{Cell, RefCell},
    io::{Cursor, Read},
    rc::Rc,
};
use tao::{event_loop::EventLoopProxy, window::WindowId};
use webview2_com::{Microsoft::Web::WebView2::Win32::*, *};
use windows::core::{HSTRING, Interface};
use wry::{WebView, WebViewExtWindows};

pub struct Protection {
    ads: Engine,
    tracking: Engine,
    mining: Engine,
    fingerprints: Engine,
    pub blocked: Cell<u64>,
}
#[derive(Default)]
pub struct PageProtection {
    cookies: Option<(bool, bool)>,
    youtube: Option<(Value, Option<HSTRING>)>,
    fingerprint: Option<HSTRING>,
}
fn engine(text: String) -> Engine {
    let mut set = FilterSet::new(false);
    set.add_filter_list(text, ParseOptions::default());
    Engine::new_with_filter_set(set)
}
impl Protection {
    pub fn new() -> Result<Self> {
        let mut zip = zip::ZipArchive::new(Cursor::new(include_bytes!(
            "../assets/protection/filters.zip"
        )))?;
        let mut read = |name: &str| -> Result<String> {
            let mut s = String::new();
            zip.by_name(name)?.read_to_string(&mut s)?;
            Ok(s)
        };
        Ok(Self {
            ads: engine(read("russian.txt")?),
            tracking: engine(read("easyprivacy.txt")?),
            mining: engine(read("nocoin.txt")?),
            fingerprints: engine(read("fingerprinting.txt")?),
            blocked: Cell::new(0),
        })
    }
    pub fn blocked_request(
        &self,
        policy: &PrivacySettings,
        private: bool,
        url: &str,
        source: &str,
        kind: &str,
        method: &str,
    ) -> bool {
        let ads = policy.blocks_ads(source);
        let custom = policy.tracking_mode == "custom";
        let strict = policy.tracking_mode == "strict";
        let content = if custom {
            policy.tracking_content && (policy.tracking_scope == "always" || private)
        } else {
            strict || private
        };
        let miner = if custom { policy.cryptominers } else { true };
        let known = if custom {
            policy.known_fingerprints
        } else {
            true
        };
        let content = content
            && !(custom
                && policy.basic_site_fixes
                && (is_service(url, false) || (policy.minor_site_fixes && is_service(url, true))));
        if !(ads || content || miner || known) {
            return false;
        }
        let Ok(request) = Request::new(url, source, kind, method) else {
            return false;
        };
        (ads && self.ads.check_network_request(&request).should_block())
            || (content && self.tracking.check_network_request(&request).should_block())
            || (miner && self.mining.check_network_request(&request).should_block())
            || (known
                && self
                    .fingerprints
                    .check_network_request(&request)
                    .should_block())
    }
    pub fn cosmetic_script(
        &self,
        policy: &PrivacySettings,
        url: &str,
        classes: &[String],
        ids: &[String],
    ) -> String {
        if !policy.blocks_ads(url) {
            return "document.getElementById('slim-adblock-style')?.remove()".into();
        }
        let resources = self.ads.url_cosmetic_resources(url);
        let mut selectors = resources.hide_selectors;
        if !resources.generichide {
            selectors.extend(self.ads.hidden_class_id_selectors(
                classes,
                ids,
                &resources.exceptions,
            ));
        }
        let groups = selectors
            .into_iter()
            .filter(|s| !s.contains(":has-text("))
            .map(|selector| format!("{selector}{{display:none!important}}"))
            .collect::<String>();
        format!(
            "(()=>{{let s=document.getElementById('slim-adblock-style');if(!s){{s=document.createElement('style');s.id='slim-adblock-style';(document.head||document.documentElement).append(s)}}s.textContent={}}})()",
            serde_json::to_string(&groups).unwrap_or_default()
        )
    }
}
fn youtube_policy(policy: &PrivacySettings) -> Value {
    serde_json::json!({
        "enabled": policy.adblock_enabled && policy.youtube_adblock_enabled,
        "exceptions": policy.adblock_exceptions,
    })
}
fn is_service(url: &str, minor: bool) -> bool {
    let host = url::Url::parse(url)
        .ok()
        .and_then(|u| u.host_str().map(str::to_owned))
        .unwrap_or_default();
    let domains = if minor {
        &[
            "youtube.com",
            "youtube-nocookie.com",
            "ytimg.com",
            "vimeo.com",
            "disqus.com",
        ][..]
    } else {
        &[
            "recaptcha.net",
            "gstatic.com",
            "accounts.google.com",
            "challenges.cloudflare.com",
        ][..]
    };
    domains
        .iter()
        .any(|d| host == *d || host.ends_with(&format!(".{d}")))
}
pub fn hook(
    view: &WebView,
    store: Rc<RefCell<model::Store>>,
    protection: Rc<Protection>,
    private: bool,
    environment: ICoreWebView2Environment,
) -> Result<()> {
    let core = view.webview();
    let mut token = 0;
    unsafe {
        core.cast::<ICoreWebView2_22>()?
            .AddWebResourceRequestedFilterWithRequestSourceKinds(
                &HSTRING::from("*"),
                COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                COREWEBVIEW2_WEB_RESOURCE_REQUEST_SOURCE_KINDS_ALL,
            )?;
        core.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |sender, args| {
                let (Some(core), Some(args)) = (sender, args) else {
                    return Ok(());
                };
                let request = args.Request()?;
                let url = engine::string(|p| request.Uri(p))?;
                if !model::is_web(&url) && !url.starts_with("ws://") && !url.starts_with("wss://") {
                    return Ok(());
                }
                let source = engine::string(|p| core.Source(p)).unwrap_or_default();
                let source = if model::is_web(&source) {
                    source
                } else {
                    url.clone()
                };
                let policy = &store.borrow().settings.privacy;
                if policy.tracking_mode == "custom" && policy.do_not_track {
                    request
                        .Headers()?
                        .SetHeader(&HSTRING::from("DNT"), &HSTRING::from("1"))?;
                }
                let mut context = COREWEBVIEW2_WEB_RESOURCE_CONTEXT::default();
                args.ResourceContext(&mut context)?;
                let kind = match context {
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT => "document",
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT => "script",
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE => "image",
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_STYLESHEET => "stylesheet",
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FONT => "font",
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_MEDIA => "media",
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST
                    | COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FETCH => "xmlhttprequest",
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_PING => "ping",
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_WEBSOCKET => "websocket",
                    _ => "other",
                };
                let method = engine::string(|p| request.Method(p))?;
                if protection.blocked_request(policy, private, &url, &source, kind, &method) {
                    let response = environment.CreateWebResourceResponse(
                        None,
                        403,
                        &HSTRING::from("Forbidden"),
                        &HSTRING::from("Content-Type: text/plain\r\nCache-Control: no-store"),
                    )?;
                    args.SetResponse(&response)?;
                    protection.blocked.set(protection.blocked.get() + 1);
                }
                Ok(())
            })),
            &mut token,
        )?;
    }
    Ok(())
}
pub fn apply(
    view: &WebView,
    policy: &PrivacySettings,
    private: bool,
    scripts: &mut PageProtection,
    proxy: EventLoopProxy<Event>,
    id: WindowId,
) -> Result<()> {
    let core = view.webview();
    let live_update = scripts.cookies.is_some();
    let cookies =
        policy.tracking_mode == "strict" || (policy.tracking_mode == "custom" && policy.cookies);
    let strict = cookies && (policy.tracking_mode == "strict" || policy.cookie_mode == "strict");
    if scripts.cookies != Some((cookies, strict)) {
        let params = serde_json::json!({
            "enableThirdPartyCookieRestriction": cookies,
            "disableThirdPartyCookieMetadata": strict,
            "disableThirdPartyCookieHeuristics": strict,
        });
        call(
            &core,
            "Network.setCookieControls",
            &params.to_string(),
            proxy,
            id,
        )?;
        scripts.cookies = Some((cookies, strict));
    }

    let youtube = youtube_policy(policy);
    if scripts.youtube.as_ref().map(|(current, _)| current) != Some(&youtube) {
        let was_enabled = scripts.youtube.as_ref().is_some_and(|(_, id)| id.is_some());
        let enabled = youtube["enabled"] == true;
        if let Some((_, Some(script))) = &scripts.youtube {
            unsafe { core.RemoveScriptToExecuteOnDocumentCreated(script)? };
        }
        scripts.youtube = None;
        let source = format!("({})({youtube})", include_str!("../ui/youtube-guard.js"));
        let registered = if enabled {
            Some(register(&core, &source)?)
        } else {
            None
        };
        scripts.youtube = Some((youtube, registered));
        if live_update && (enabled || was_enabled) {
            view.evaluate_script(&source)?;
        }
    }
    let enabled = policy.tracking_mode == "strict"
        || (policy.tracking_mode == "custom"
            && policy.suspected_fingerprints
            && (private || policy.fingerprinting_scope == "always"));
    if enabled {
        if scripts.fingerprint.is_none() {
            let source = include_str!("../ui/fingerprint-guard.js");
            scripts.fingerprint = Some(register(&core, source)?);
            if live_update {
                view.evaluate_script(source)?;
            }
        }
    } else if let Some(script) = &scripts.fingerprint {
        unsafe { core.RemoveScriptToExecuteOnDocumentCreated(script)? };
        scripts.fingerprint = None;
    }
    Ok(())
}
fn register(core: &ICoreWebView2, source: &str) -> Result<HSTRING> {
    let target = core.clone();
    let source = HSTRING::from(source);
    let id = Rc::new(Cell::new(HSTRING::new()));
    let completed = id.clone();
    AddScriptToExecuteOnDocumentCreatedCompletedHandler::wait_for_async_operation(
        Box::new(move |handler| unsafe {
            target
                .AddScriptToExecuteOnDocumentCreated(&source, &handler)
                .map_err(Into::into)
        }),
        Box::new(move |result, identifier| {
            result?;
            completed.set(identifier.into());
            Ok(())
        }),
    )?;
    Ok(id.take())
}
fn call(
    core: &ICoreWebView2,
    method: &str,
    params: &str,
    proxy: EventLoopProxy<Event>,
    id: WindowId,
) -> Result<()> {
    let name = method.to_owned();
    unsafe {
        core.CallDevToolsProtocolMethod(
            &HSTRING::from(method),
            &HSTRING::from(params),
            &CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |result, _| {
                if let Err(e) = result {
                    let _ = proxy
                        .send_event(Event::Notice(id, format!("Защита: {name} недоступен: {e}")));
                }
                Ok(())
            })),
        )?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn network_toggle_and_origin_exception_really_change_matching() {
        let p = Protection::new().unwrap();
        let mut s = PrivacySettings::default();
        assert!(p.blocked_request(
            &s,
            false,
            "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js",
            "https://example.com/",
            "script",
            "GET"
        ));
        s.adblock_enabled = false;
        assert!(!p.blocked_request(
            &s,
            false,
            "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js",
            "https://example.com/",
            "script",
            "GET"
        ));
        s.adblock_enabled = true;
        s.adblock_exceptions.push("https://example.com".into());
        assert!(!p.blocked_request(
            &s,
            false,
            "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js",
            "https://example.com/",
            "script",
            "GET"
        ));
    }
    #[test]
    fn cryptomining_is_independent_of_ads() {
        let p = Protection::new().unwrap();
        let mut s = PrivacySettings {
            adblock_enabled: false,
            tracking_mode: "custom".into(),
            tracking_content: false,
            known_fingerprints: false,
            ..Default::default()
        };
        assert!(p.blocked_request(
            &s,
            false,
            "https://coin-hive.com/lib/coinhive.min.js",
            "https://example.com/",
            "script",
            "GET"
        ));
        s.cryptominers = false;
        assert!(!p.blocked_request(
            &s,
            false,
            "https://coin-hive.com/lib/coinhive.min.js",
            "https://example.com/",
            "script",
            "GET"
        ));
    }
    #[test]
    fn youtube_preference_migrates_and_respects_the_main_switch() {
        let mut policy: PrivacySettings =
            serde_json::from_str(r#"{"AdblockEnabled":true}"#).unwrap();
        assert_eq!(youtube_policy(&policy)["enabled"], true);
        policy.youtube_adblock_enabled = false;
        assert_eq!(youtube_policy(&policy)["enabled"], false);
        assert!(policy.blocks_ads("https://example.com"));
        policy.youtube_adblock_enabled = true;
        policy.adblock_enabled = false;
        assert_eq!(youtube_policy(&policy)["enabled"], false);
    }
}
