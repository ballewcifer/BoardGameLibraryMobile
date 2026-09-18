import time, jwt, requests

KEY_ID = "QZCD3CG6NH"
ISSUER = "c825b281-04e1-4654-88c8-7ebfc6564611"
P8 = r"C:\Users\tballew\Documents\GitHub\BoardGameLibraryMobile\credentials\AuthKey_QZCD3CG6NH.p8"
APP_ID = "6802402057"
API = "https://api.appstoreconnect.apple.com"

def session():
    now = int(time.time())
    tok = jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 900, "aud": "appstoreconnect-v1"},
                     open(P8).read(), algorithm="ES256", headers={"kid": KEY_ID, "typ": "JWT"})
    s = requests.Session()
    s.headers["Authorization"] = f"Bearer {tok}"
    return s
