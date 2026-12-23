import sys
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, white
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

pdfmetrics.registerFont(TTFont("Seg", r"C:\Windows\Fonts\segoeui.ttf"))
pdfmetrics.registerFont(TTFont("Seg-Bold", r"C:\Windows\Fonts\segoeuib.ttf"))
pdfmetrics.registerFont(TTFont("Seg-Light", r"C:\Windows\Fonts\segoeuisl.ttf"))
pdfmetrics.registerFontFamily("Seg", normal="Seg", bold="Seg-Bold", italic="Seg", boldItalic="Seg-Bold")

NAVY900 = HexColor("#0E2A47"); NAVY800 = HexColor("#13395F"); BLUE600 = HexColor("#1366C9")
BLUE050 = HexColor("#E7F0FB"); INK900 = HexColor("#16202B"); INK600 = HexColor("#51606E")
INK500 = HexColor("#6B7785"); LINE = HexColor("#D9E0E7"); BG = HexColor("#F4F6F8")
ACCENTS = [HexColor(x) for x in ("#1366C9", "#2E7D32", "#B26A00", "#6A1B9A", "#00838F", "#C62828", "#3949AB", "#00695C")]

W, H = letter
M = 40
GAP = 14
COLW = (W - 2 * M - GAP) / 2

body = ParagraphStyle("body", fontName="Seg", fontSize=9.3, leading=12.6, textColor=INK600)
btitle = ParagraphStyle("ct", fontName="Seg-Bold", fontSize=12.5, leading=15, textColor=INK900)
csub = ParagraphStyle("cs", fontName="Seg", fontSize=8.8, leading=11.5, textColor=INK500)

FEATURES = [
    ("Build your library", "Four ways to fill the shelf", [
        "<b>Sync from BoardGameGeek</b> in one tap: owned, wishlist, for trade, preordered and more",
        "<b>Scan a barcode</b> on the box and confirm the match <b>(beta)</b>",
        "<b>Search and add</b> single games from BGG, sorted into games, expansions and promos, or <b>add one manually</b>; choosing a status is optional",
        "Expansions link to their base game, both ways",
    ]),
    ("Lend with confidence", "A true lending library", [
        "Check games out to <b>friends</b> with due dates; star your <b>favorite friends</b> to keep them on top",
        "See at a glance what is out, overdue, or available",
        "Full loan history, and an easy check-in",
        "Only games you own can be lent; wishlist items show their real status",
    ]),
    ("Log every play", "Know who wins", [
        "Date, players, winner (or no winner), duration and scores",
        "Winner is picked from that game's player list",
        "<b>Duplicate a play</b> for a rematch, and share a monthly recap card",
        "Look up any game: how many times you played it, and when",
        "Most-played games and a win leaderboard",
        "New players become friends automatically",
        "<b>Friend groups</b>: add your whole crew to a play in one tap",
    ]),
    ("Find the right game", "Never argue about what to play", [
        "Filter by players, best-at, time, complexity, type, tags and favorites",
        "<b>Cooperative or competitive</b>, detected from BGG and editable",
        "Multi-select <b>collection status</b> filter",
        "<b>Game Picker</b>: choose players, time, complexity and type, tap Pick, then Pick again; skips expansions and promos",
        "Mark <b>unplayed</b> games with a corner ribbon; logging a play clears it",
    ]),
    ("More than one collection", "Compare shelves", [
        "Sync several BGG users into one library",
        "Compare two collections <b>side by side</b>: shared, only in one, only in the other",
        "See <b>who owns</b> each game on its card and page",
        "Claim a collection as yours with just your BGG username",
        "Assign a synced collection to a friend",
    ]),
    ("Make it yours", "Your library, your way", [
        "Favorites, tags, ratings and personal notes",
        "Custom cover photos and 3D-insert badges",
        "Best-at player count, editable per game",
        "Choose a color theme",
        "Cards, covers-only <b>Shelf</b> or table view, with small, medium and large cards",
        "Clear, readable colors: every theme passes the 4.5:1 contrast standard",
    ]),
    ("Big screens and foldables", "Two panes, your place kept", [
        "Tablets and foldables show the list on one side and the details on the other",
        "<b>Fold or unfold</b> and stay exactly where you were, even mid-play-log",
        "Forms open beside the game; the Dashboard spreads into columns",
        "Keeps clear of the iPhone Duo's clock and battery panel",
    ]),
    ("Private and offline", "Your data stays yours", [
        "No account, no ads, no subscription",
        "Everything lives on your device and works offline",
        "BGG sync is <b>read-only</b>: it never writes back to your account",
        "Barcode and sync talk only to those services, never to ours",
    ]),
    ("Backup and restore", "Move phones without losing anything", [
        "Export friends, plays, loans, <b>manually added games</b>, favorites, tags, ratings and cover photos",
        "Reinstalling? Sync with BGG first, then import your backup",
        "Friends' BGG usernames come along too",
    ]),
]

PLATFORMS = [
    ("AND", "Android", "Phones, tablets"), ("iOS", "iOS", "iPhone, iPad"),
    ("WIN", "Windows", "Desktop app"), ("MAC", "macOS", "Desktop app"),
]

STEPS = [
    ("Sync or add games", "Sync from BGG, search, add by hand, or scan a box (beta)."),
    ("Add your friends", "Family, roommates, regulars. Add them once, reuse everywhere."),
    ("Lend and log plays", "Check games out, track what is overdue, record who won."),
]

RECENT = [
    "Two panes on tablets and foldables",
    "Game Picker with Pick again",
    "Dashboard quick actions",
    "Shelf view and side-by-side compare",
    "See who owns each game",
    "Duplicate a play; no-winner option",
]


def footer(c, page, total):
    c.setFillColor(INK500); c.setFont("Seg", 8)
    c.drawString(M, 24, "Board Game Library  |  Mobile v3.2.0  |  Desktop v8.0.0")
    c.drawRightString(W - M, 24, f"{page} / {total}")
    c.setStrokeColor(LINE); c.setLineWidth(0.6); c.line(M, 36, W - M, 36)


def band(c, tall):
    hh = 168 if tall else 64
    c.setFillColor(NAVY900); c.rect(0, H - hh, W, hh, stroke=0, fill=1)
    c.setFillColor(NAVY800); c.rect(0, H - hh, W, 5, stroke=0, fill=1)
    # decorative dice pips
    c.setFillColor(HexColor("#1B4B79"))
    for cx, cy, r in ((W - 92, H - hh + 78, 46), (W - 40, H - hh + 128, 26), (W - 150, H - hh + 30, 18)):
        if tall or r < 30:
            c.circle(cx, cy, r, stroke=0, fill=1)
    if tall:
        c.setFillColor(white); c.setFont("Seg-Bold", 34); c.drawString(M, H - 78, "Board Game Library")
        c.setFillColor(HexColor("#C7D6E6")); c.setFont("Seg-Light", 15)
        c.drawString(M, H - 102, "Your collection, run like a real lending library.")
        x = M
        for label in ("Works offline", "No account or ads", "Android  iOS  Windows  macOS"):
            tw = pdfmetrics.stringWidth(label, "Seg-Bold", 9.5) + 22
            c.setFillColor(BLUE600); c.roundRect(x, H - 145, tw, 22, 11, stroke=0, fill=1)
            c.setFillColor(white); c.setFont("Seg-Bold", 9.5); c.drawString(x + 11, H - 138, label)
            x += tw + 8
    else:
        c.setFillColor(white); c.setFont("Seg-Bold", 15); c.drawString(M, H - 38, "Board Game Library")
        c.setFillColor(HexColor("#C7D6E6")); c.setFont("Seg", 10); c.drawString(M + 152, H - 37, "Features, continued")


def card(c, x, y_top, idx, title, sub, bullets, draw=True, force_h=None):
    accent = ACCENTS[idx % len(ACCENTS)]
    pad = 14
    inner = COLW - pad * 2 - 6
    paras = [Paragraph(b, body) for b in bullets]
    heights = []
    for p in paras:
        _, h = p.wrap(inner - 12, 1000); heights.append(h)
    tp = Paragraph(title, btitle); _, th = tp.wrap(inner, 100)
    sp = Paragraph(sub, csub); _, sh = sp.wrap(inner, 100)
    total = pad + th + 2 + sh + 9 + sum(heights) + 5 * len(paras) + pad - 2
    if not draw:
        return total
    total = force_h or total
    y = y_top - total
    c.setFillColor(HexColor("#0E2A47")); c.setFillAlpha(0.05); c.roundRect(x + 1.5, y - 2, COLW, total, 10, stroke=0, fill=1); c.setFillAlpha(1)
    c.setFillColor(white); c.setStrokeColor(LINE); c.setLineWidth(0.7); c.roundRect(x, y, COLW, total, 10, stroke=1, fill=1)
    c.setFillColor(accent); c.roundRect(x, y, 6, total, 3, stroke=0, fill=1)
    cy = y_top - pad
    tp.drawOn(c, x + pad + 6, cy - th); cy -= th + 2
    sp.drawOn(c, x + pad + 6, cy - sh); cy -= sh + 9
    for p, h in zip(paras, heights):
        c.setFillColor(accent); c.circle(x + pad + 10, cy - 6.4, 2.2, stroke=0, fill=1)
        p.drawOn(c, x + pad + 6 + 12, cy - h); cy -= h + 5
    return total


def platform_strip(c, y_top):
    c.setFillColor(NAVY900); c.setFont("Seg-Bold", 12.5); c.drawString(M, y_top - 12, "Runs where you play")
    y = y_top - 22 - 54
    n = len(PLATFORMS); bw = (W - 2 * M - GAP * (n - 1)) / n
    for i, (code, a, b) in enumerate(PLATFORMS):
        x = M + i * (bw + GAP)
        c.setFillColor(BLUE050); c.setStrokeColor(HexColor("#B9D3F2")); c.roundRect(x, y, bw, 54, 10, stroke=1, fill=1)
        c.setFillColor(BLUE600); c.circle(x + 22, y + 27, 12, stroke=0, fill=1)
        c.setFillColor(white); c.setFont("Seg-Bold", 6.6); c.drawCentredString(x + 22, y + 24.7, code)
        c.setFillColor(INK900); c.setFont("Seg-Bold", 10.5); c.drawString(x + 40, y + 30, a)
        c.setFillColor(INK500); c.setFont("Seg", 8); c.drawString(x + 40, y + 17, b)
    return y


def steps_strip(c, y_top):
    c.setFillColor(NAVY900); c.setFont("Seg-Bold", 12.5); c.drawString(M, y_top - 12, "Get started in three steps")
    tw = (W - 2 * M - GAP * 2) / 3
    top = y_top - 24
    hh = 74
    for i, (t, d) in enumerate(STEPS):
        x = M + i * (tw + GAP)
        c.setFillColor(white); c.setStrokeColor(LINE); c.setLineWidth(0.7); c.roundRect(x, top - hh, tw, hh, 10, stroke=1, fill=1)
        c.setFillColor(ACCENTS[i]); c.circle(x + 24, top - 24, 12, stroke=0, fill=1)
        c.setFillColor(white); c.setFont("Seg-Bold", 12); c.drawCentredString(x + 24, top - 28.2, str(i + 1))
        c.setFillColor(INK900); c.setFont("Seg-Bold", 11); c.drawString(x + 44, top - 28, t)
        p = Paragraph(d, ParagraphStyle("sd", fontName="Seg", fontSize=8.8, leading=11.5, textColor=INK600))
        _, ph = p.wrap(tw - 30, 60); p.drawOn(c, x + 15, top - 40 - ph - 2)
    return top - hh


def recent_panel(c, y_top):
    hh = 112
    y = y_top - hh
    c.setFillColor(NAVY900); c.roundRect(M, y, W - 2 * M, hh, 12, stroke=0, fill=1)
    c.setFillColor(BLUE600); c.roundRect(M + 16, y + hh - 30, 96, 18, 9, stroke=0, fill=1)
    c.setFillColor(white); c.setFont("Seg-Bold", 8.5); c.drawString(M + 26, y + hh - 24.5, "NEW  |  v3.0")
    c.setFont("Seg-Bold", 13); c.drawString(M + 124, y + hh - 26, "Recently added")
    colw = (W - 2 * M - 32) / 2
    for i, item in enumerate(RECENT):
        col, row = divmod(i, 3)
        x = M + 16 + col * colw
        yy = y + hh - 52 - row * 19
        c.setFillColor(HexColor("#7FB2F0")); c.circle(x + 3, yy + 3.2, 2.4, stroke=0, fill=1)
        c.setFillColor(HexColor("#DCE8F7")); c.setFont("Seg", 9.2); c.drawString(x + 12, yy, item)
    return y


def accessibility_note(c, y_top):
    txt = ("<b>Built to be used by everyone.</b> Screen reader labels throughout the mobile app, larger touch "
           "targets and Escape-to-close on every desktop dialog.")
    p = Paragraph(txt, ParagraphStyle("a", fontName="Seg", fontSize=9.5, leading=13, textColor=INK600))
    _, h = p.wrap(W - 2 * M - 28, 100)
    total = h + 22
    y = y_top - total
    c.setFillColor(BG); c.setStrokeColor(LINE); c.roundRect(M, y, W - 2 * M, total, 10, stroke=1, fill=1)
    p.drawOn(c, M + 14, y + 11)
    return y


def build(path, total=2):
    c = canvas.Canvas(path, pagesize=letter)
    c.setTitle("Board Game Library - Feature List"); c.setAuthor("ballewcifer")
    c.setSubject("Feature overview")
    page = 1
    band(c, True)
    y = H - 168 - 22
    bottom = 48
    rows = [FEATURES[i:i + 2] for i in range(0, len(FEATURES), 2)]
    idx = 0
    for row in rows:
        hs = [card(c, 0, 0, 0, t, s, b, draw=False) for (t, s, b) in row]
        rh = max(hs)
        if y - rh < bottom:
            footer(c, page, total); c.showPage(); page += 1
            band(c, False); y = H - 64 - 20
        for j, (t, s, b) in enumerate(row):
            card(c, M + j * (COLW + GAP), y, idx, t, s, b, force_h=rh)
            idx += 1
        y -= rh + GAP
    if page == 1 or y - 340 < bottom:   # the closing blocks need ~340pt
        footer(c, page, total); c.showPage(); page += 1
        band(c, False); y = H - 64 - 20
    y = steps_strip(c, y) - GAP - 6
    y = recent_panel(c, y) - GAP - 8
    y = platform_strip(c, y) - GAP - 4
    accessibility_note(c, y)
    footer(c, page, total)
    c.save()
    return page

if __name__ == "__main__":
    n = build(sys.argv[1])
    print("pages:", build(sys.argv[1], n))
