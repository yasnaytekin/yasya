#!/usr/bin/env python3
"""
TestFlight için geçici imza (cihaz kaydı ve Admin anahtarı gerektirmez).

  python3 signing.py setup    -> dağıtım sertifikası + 2 App Store profili oluşturur,
                                 sertifikayı geçici anahtar zincirine, profilleri Xcode'a kurar
  python3 signing.py cleanup  -> oluşturduğu sertifikayı iptal eder, profilleri siler

Ortam: ASC_KEY_ID, ASC_ISSUER_ID, ~/private_keys/AuthKey_<id>.p8, RUNNER_TEMP, GITHUB_ENV, GITHUB_RUN_NUMBER
"""
import base64, json, os, pathlib, plistlib, subprocess, sys, time, urllib.request, urllib.error
import jwt  # pip install pyjwt cryptography

BUNDLES = {"app": "com.yasin.yasya", "widget": "com.yasin.yasya.widgets"}
API = "https://api.appstoreconnect.apple.com/v1"
TMP = pathlib.Path(os.environ.get("RUNNER_TEMP", "/tmp")) / "signing"
STATE = TMP / "state.json"
KC = str(TMP / "yasya.keychain-db")
KC_PW = "yasya-ci"
P12_PW = "yasya"


def token():
    kid = os.environ["ASC_KEY_ID"]
    key = (pathlib.Path.home() / "private_keys" / f"AuthKey_{kid}.p8").read_text()
    now = int(time.time())
    # saat kaymasına karşı iat biraz geriden; ömür 20 dakikanın altında
    return jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now - 60, "exp": now + 900, "aud": "appstoreconnect-v1"},
                      key, algorithm="ES256", headers={"kid": kid, "typ": "JWT"})


def api(method, path, body=None, tries=5):
    path = path.replace("[", "%5B").replace("]", "%5D")
    for attempt in range(1, tries + 1):
        req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                     headers={"Authorization": f"Bearer {token()}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read()
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors="replace")
            # Apple ara sıra geçerli jetona da 401 / 5xx dönebiliyor: yeni jetonla tekrar dene
            if e.code in (401, 429, 500, 502, 503, 504) and attempt < tries:
                print(f"  {method} {path} -> {e.code}, {attempt}. deneme, tekrar deneniyor…", flush=True)
                time.sleep(3 * attempt)
                continue
            raise SystemExit(f"App Store Connect API {method} {path} -> {e.code}\n{msg}")
        except urllib.error.URLError as e:
            if attempt < tries:
                time.sleep(3 * attempt); continue
            raise SystemExit(f"App Store Connect API {method} {path} -> {e}")


def sh(*cmd, **kw):
    print("+", " ".join(cmd) if len(" ".join(cmd)) < 200 else cmd[0] + " …", flush=True)
    return subprocess.run(cmd, check=True, **kw)


def setup():
    TMP.mkdir(parents=True, exist_ok=True)
    run = os.environ.get("GITHUB_RUN_NUMBER", str(int(time.time())))
    state = {"profiles": []}

    # 1) anahtar + CSR (LibreSSL: macOS anahtar zinciriyle uyumlu p12 üretir)
    ossl = "/usr/bin/openssl"
    sh(ossl, "genrsa", "-out", str(TMP / "key.pem"), "2048")
    sh(ossl, "req", "-new", "-key", str(TMP / "key.pem"), "-out", str(TMP / "csr.pem"),
       "-subj", "/emailAddress=ci@yasya/CN=Yasya CI/C=TR")
    csr = (TMP / "csr.pem").read_text()

    # 2) dağıtım sertifikası
    cert = api("POST", "/certificates", {"data": {"type": "certificates", "attributes": {"certificateType": "DISTRIBUTION", "csrContent": csr}}})
    state["certificate"] = cert["data"]["id"]
    STATE.write_text(json.dumps(state))
    (TMP / "cert.cer").write_bytes(base64.b64decode(cert["data"]["attributes"]["certificateContent"]))
    sh(ossl, "x509", "-inform", "DER", "-in", str(TMP / "cert.cer"), "-out", str(TMP / "cert.pem"))
    sh(ossl, "pkcs12", "-export", "-inkey", str(TMP / "key.pem"), "-in", str(TMP / "cert.pem"),
       "-out", str(TMP / "cert.p12"), "-passout", f"pass:{P12_PW}")

    # 3) geçici anahtar zinciri
    sh("security", "create-keychain", "-p", KC_PW, KC)
    sh("security", "set-keychain-settings", "-lut", "21600", KC)
    sh("security", "unlock-keychain", "-p", KC_PW, KC)
    wwdr = TMP / "AppleWWDRCAG3.cer"
    urllib.request.urlretrieve("https://www.apple.com/certificateauthority/AppleWWDRCAG3.cer", wwdr)
    subprocess.run(["security", "import", str(wwdr), "-k", KC], check=False)
    sh("security", "import", str(TMP / "cert.p12"), "-k", KC, "-P", P12_PW, "-T", "/usr/bin/codesign", "-T", "/usr/bin/security")
    sh("security", "set-key-partition-list", "-S", "apple-tool:,apple:,codesign:", "-s", "-k", KC_PW, KC, stdout=subprocess.DEVNULL)
    existing = subprocess.run(["security", "list-keychains", "-d", "user"], capture_output=True, text=True).stdout.split()
    sh("security", "list-keychains", "-d", "user", "-s", KC, *[k.strip('"') for k in existing])

    # 4) App Store profilleri
    pdir = pathlib.Path.home() / "Library/MobileDevice/Provisioning Profiles"
    pdir.mkdir(parents=True, exist_ok=True)
    env = []
    for key, ident in BUNDLES.items():
        found = api("GET", f"/bundleIds?filter[identifier]={ident}&limit=20")
        bid = next((b["id"] for b in found["data"] if b["attributes"]["identifier"] == ident), None)
        if not bid:
            raise SystemExit(f"Bundle ID bulunamadı: {ident}")
        name = f"Yasya CI {key} {run}"
        prof = api("POST", "/profiles", {"data": {"type": "profiles", "attributes": {"name": name, "profileType": "IOS_APP_STORE"},
                   "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bid}},
                                     "certificates": {"data": [{"type": "certificates", "id": state["certificate"]}]}}}})
        state["profiles"].append(prof["data"]["id"])
        STATE.write_text(json.dumps(state))
        content = base64.b64decode(prof["data"]["attributes"]["profileContent"])
        uuid = prof["data"]["attributes"]["uuid"]
        (pdir / f"{uuid}.mobileprovision").write_bytes(content)
        env.append(f"YASYA_{key.upper()}_PROFILE={name}")

    env.append(f"YASYA_KEYCHAIN={KC}")
    with open(os.environ.get("GITHUB_ENV", "/dev/null"), "a") as f:
        f.write("\n".join(env) + "\n")
    # dışa aktarma ayarları
    opts = {"method": "app-store-connect", "destination": "upload", "teamID": os.environ.get("TEAM_ID", ""),
            "signingStyle": "manual", "signingCertificate": "Apple Distribution",
            "provisioningProfiles": {BUNDLES[k]: f"Yasya CI {k} {run}" for k in BUNDLES},
            "manageAppVersionAndBuildNumber": False}
    (pathlib.Path("build")).mkdir(exist_ok=True)
    with open("build/ExportOptions.plist", "wb") as f:
        plistlib.dump(opts, f)
    print("İmza hazır:", ", ".join(env[:2]))


def cleanup():
    if not STATE.exists():
        print("Temizlenecek bir şey yok"); return
    state = json.loads(STATE.read_text())
    for pid in state.get("profiles", []):
        try: api("DELETE", f"/profiles/{pid}"); print("profil silindi", pid)
        except SystemExit as e: print(e)
    if state.get("certificate"):
        try: api("DELETE", f"/certificates/{state['certificate']}"); print("sertifika iptal edildi", state["certificate"])
        except SystemExit as e: print(e)
    subprocess.run(["security", "delete-keychain", KC], check=False)


if __name__ == "__main__":
    {"setup": setup, "cleanup": cleanup}[sys.argv[1]]()
