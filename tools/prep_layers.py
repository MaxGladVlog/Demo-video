"""Derive clay, wireframe and selection layers from the placeholder image, cut into build parts."""
import os

import cv2
import numpy as np
from scipy.interpolate import RBFInterpolator

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SRC = f"{ROOT}/assets/placeholder"
OUT = f"{ROOT}/comp/layers"
REF_W = 1568
W, H = 2880, 1620

# Matching landmarks measured on 1568 px wide previews: final, unused draft, wire.
POINTS = np.array([
    (611, 88, 583, 28, 523, 28), (291, 401, 143, 406, 70, 418), (1010, 357, 1061, 361, 1030, 370),
    (1330, 414, 1440, 428, 1494, 441), (930, 341, 978, 341, 945, 352), (380, 376, 258, 377, 180, 388),
    (980, 148, 1016, 102, 1013, 95), (1063, 152, 1122, 105, 1127, 98), (1065, 266, 1121, 253, 1126, 259),
    (538, 360, 487, 355, 424, 374), (779, 342, 787, 345, 748, 352), (655, 162, 631, 112, 581, 118),
    (340, 586, 194, 656, 126, 682), (340, 420, 194, 428, 126, 447), (710, 601, 692, 671, 648, 697),
    (710, 402, 692, 408, 648, 425), (970, 611, 1004, 680, 991, 706), (970, 387, 1004, 393, 991, 410),
    (502, 574, 417, 641, 364, 664), (502, 428, 417, 437, 364, 458), (822, 588, 828, 656, 799, 680),
    (822, 412, 828, 428, 799, 443), (1098, 598, 1146, 657, 1165, 690), (1098, 405, 1146, 420, 1165, 437),
    (1196, 422, 1284, 432, 1302, 458), (1248, 550, 1342, 620, 1378, 634), (1301, 582, 1404, 662, 1456, 676),
    (1302, 626, 1404, 719, 1456, 748), (331, 643, 184, 742, 105, 773), (994, 683, 1031, 785, 1018, 820),
    (655, 675, 607, 780, 552, 823), (805, 686, 817, 792, 787, 834),
], float)

# Part polygons in final-image preview coordinates, highest priority first.
PARTS = [
    ("chimney", [[(979, 145), (1004, 138), (1004, 128), (1031, 126), (1033, 138), (1064, 150), (1066, 166),
                  (1066, 266), (1050, 263), (980, 209)]]),
    ("frame", [
        [(289, 401), (1010, 357), (1331, 413), (1328, 430), (1010, 384), (299, 419)],
        [(339, 416), (362, 416), (362, 586), (339, 586)], [(440, 420), (454, 420), (454, 580), (440, 580)],
        [(709, 398), (733, 398), (733, 602), (709, 602)], [(969, 383), (999, 383), (999, 612), (969, 612)],
        [(358, 417), (390, 415), (358, 458)], [(418, 424), (447, 422), (447, 456)],
        [(681, 401), (712, 399), (712, 440)], [(730, 398), (764, 396), (730, 442)],
        [(936, 389), (972, 386), (972, 430)], [(996, 384), (1020, 386), (996, 418)]]),
    ("foundation", [[(328, 586), (440, 579), (500, 576), (820, 589), (960, 592), (1100, 601), (1122, 601),
                     (1303, 582), (1303, 627), (994, 685), (878, 662), (818, 688), (652, 677), (330, 645)]]),
    ("windows", [
        [(655, 158), (730, 204), (780, 248), (780, 343), (537, 361), (537, 276)],
        [(500, 426), (771, 412), (771, 585), (500, 577)], [(820, 410), (888, 408), (888, 591), (820, 589)],
        [(890, 409), (1101, 404), (1101, 601), (890, 590)], [(1195, 420), (1250, 429), (1250, 550), (1195, 554)]]),
    ("walls", [[(650, 146), (780, 246), (900, 341), (438, 373)],
               [(440, 416), (1010, 378), (1303, 424), (1303, 585), (1122, 603), (440, 581)]]),
    ("roof", [[(611, 86), (980, 206), (1066, 236), (1332, 411), (1332, 416), (1010, 360), (292, 404), (288, 397),
               (378, 375)]]),
]
TONE = {"chimney": 158, "frame": 186, "foundation": 150, "windows": 92, "walls": 172, "roof": 142}
DETAIL = {"chimney": 0.45, "frame": 0.35, "foundation": 0.45, "windows": 0.10, "walls": 0.40, "roof": 0.40}


def warp(img, col):
    """Resample img so its landmarks land on the final image's landmarks."""
    s = W / REF_W
    dst, src = POINTS[:, :2] * s, POINTS[:, col:col + 2] * s
    f = RBFInterpolator(dst, src, kernel="thin_plate_spline", smoothing=4, degree=1)
    gy, gx = np.mgrid[0:H + 16:16, 0:W + 16:16]
    m = f(np.stack([gx.ravel(), gy.ravel()], 1).astype(float)).reshape(*gx.shape, 2).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / 16
    mx = cv2.remap(m[..., 0], xx, yy, cv2.INTER_LINEAR)
    my = cv2.remap(m[..., 1], xx, yy, cv2.INTER_LINEAR)
    return cv2.remap(img, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def load(name):
    return cv2.resize(cv2.imread(f"{SRC}/{name}"), (W, H), interpolation=cv2.INTER_AREA)


def save(name, bgr, a):
    a = np.clip(a, 0, 1)
    cv2.imwrite(f"{OUT}/{name}.png", np.dstack([np.clip(bgr, 0, 255), a * 255]).astype(np.uint8))


def main():
    os.makedirs(OUT, exist_ok=True)
    final = load("03_final.png")
    cv2.imwrite(f"{OUT}/final.jpg", cv2.imread(f"{SRC}/03_final.png"), [cv2.IMWRITE_JPEG_QUALITY, 95])

    lum = cv2.cvtColor(final, cv2.COLOR_BGR2GRAY).astype(np.float32) + 8
    local = np.exp(cv2.GaussianBlur(np.log(lum), (0, 0), 14))
    broad = np.exp(cv2.GaussianBlur(np.log(lum), (0, 0), 90))
    rel = np.clip(np.log(lum / local), -1.2, 0.8)
    form = np.clip(np.log(local / broad), -0.8, 0.8)
    side = 1 - 0.22 * np.clip((np.mgrid[0:H, 0:W][1] * REF_W / W - 1003) / 8, 0, 1)

    wire_w = warp(load("wire_black.png").astype(np.float32).mean(2), 4)
    wire_a = np.clip((wire_w - 45) / 150, 0, 1)

    taken = np.zeros((H, W), np.float32)
    boxes = {}
    for name, polys in PARTS:
        m = np.zeros((H, W), np.uint8)
        for p in polys:
            cv2.fillPoly(m, [np.round(np.array(p) * W / REF_W * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
        m = m.astype(np.float32) / 255 * (1 - taken)
        taken = np.maximum(taken, m)
        a = m
        shade = TONE[name] * np.exp(DETAIL[name] * rel + 0.18 * form)
        if name in ("walls", "windows", "foundation"):
            shade = shade * side
        save(f"{name}_clay", shade[..., None] * np.array([[[1.0, 0.985, 0.975]]]), a)
        solid = (a > 0.5).astype(np.uint8)
        near = cv2.dilate(solid, np.ones((9, 9), np.uint8)).astype(np.float32)
        save(f"{name}_wire", np.full((H, W, 3), (214, 208, 204), np.float32), wire_a * near)
        big = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
        big = cv2.morphologyEx(big, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        ring = cv2.dilate(big, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))) - big
        save(f"{name}_sel", np.full((H, W, 3), (62, 146, 240), np.float32),
             cv2.GaussianBlur(ring.astype(np.float32), (0, 0), 0.8))
        ys, xs = np.where(solid)
        boxes[name] = [float(xs.min() / W), float(ys.min() / H), float(xs.max() / W), float(ys.max() / H)]
    save("house", final.astype(np.float32), taken)
    with open(f"{OUT}/boxes.js", "w") as f:
        f.write(f"window.BOXES = {boxes};\n".replace("'", '"'))

    prev = np.full((H, W, 3), 45, np.float32)
    for name, _ in PARTS[::-1]:
        im = cv2.imread(f"{OUT}/{name}_clay.png", -1).astype(np.float32)
        prev = prev * (1 - im[..., 3:] / 255) + im[..., :3] * im[..., 3:] / 255
        im = cv2.imread(f"{OUT}/{name}_sel.png", -1).astype(np.float32)
        prev = prev * (1 - im[..., 3:] / 255) + im[..., :3] * im[..., 3:] / 255
    over = final * 0.5 + 0.5 * cv2.cvtColor((wire_a * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    cv2.imwrite("/tmp/prep.jpg", np.vstack([prev, over])[::2, ::2])


if __name__ == "__main__":
    main()
