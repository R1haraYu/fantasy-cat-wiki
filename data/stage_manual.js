/* Hand-set character display layout (full-body mode).
 *
 * Source of truth: the in-game P_UI_Avatar_* prefabs.  Every one uses the
 * same 640x1024 RectTransform (bottom-centre pivot, scale 1) under spineRoot
 * at scale 1.2.  Their different on-screen sizes come from each skeleton's
 * own native coordinates, not from a global normalisation pass.
 *
 * Every visible character therefore has an explicit desktop ("full") and
 * phone ("fullMobile") entry below.  Values are fixed; nothing is fitted or
 * measured at runtime.  scale is relative to the game prefab and x/y are
 * offsets in the 1080x2340 showroom design grid (origin top-left).
 *
 * Desktop has a shorter visible design area than the in-game 1080x2340
 * canvas.  Two characters needed a per-character adjustment there so their
 * head/body is not cut by that stage crop:
 *   10017 爱丽丝: 0.78, y +75
 *   10035 欧米伽: 0.82, y +85
 * Their phone values, and all other characters, remain at the exact native
 * game size and root position.  Q-version rendering is a separate compact
 * mode and does not read this table.
 */
window.STAGE_MANUAL = {
  "10001": { "name": "艾琳娜", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10002": { "name": "辛德瑞拉", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10003": { "name": "克萝依", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10004": { "name": "琳赛", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10005": { "name": "阿尔法", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10006": { "name": "格洛瑞娅", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10007": { "name": "凯茜", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10008": { "name": "杰佩托", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10009": { "name": "奥斯汀", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10010": { "name": "米芙", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10011": { "name": "科薇丝", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10017": { "name": "爱丽丝", "full": { "scale": 0.78, "x": 0, "y": 75 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10018": { "name": "匹诺曹", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10019": { "name": "莉娜", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10020": { "name": "白雪", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10021": { "name": "香纶", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10022": { "name": "安琪儿", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10023": { "name": "温妮弗德", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10024": { "name": "欧罗拉", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10025": { "name": "爱洛", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10026": { "name": "安娜", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10027": { "name": "赛莉可", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10028": { "name": "霍莉", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10029": { "name": "佩德萝", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10030": { "name": "阿拉丁", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10031": { "name": "瑞恩斯", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10032": { "name": "凯伊", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10033": { "name": "奈亚", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10034": { "name": "芙蕾雅", "full": { "scale": 1, "x": 0, "y": 0 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } },
  "10035": { "name": "欧米伽", "full": { "scale": 0.82, "x": 0, "y": 85 }, "fullMobile": { "scale": 1, "x": 0, "y": 0 } }
};
