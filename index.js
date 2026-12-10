const express = require("express");
const noblox = require("noblox.js");

const app = express();
app.use(express.json());

const COOKIE = (process.env.ROBLOX_COOKIE || "").trim().replace(/^["']|["']$/g, "");
const API_SIFRE = (process.env.API_SIFRE || "").trim();
const WEBHOOK_URL = (process.env.DISCORD_WEBHOOK_URL || "").trim();

function getLicenses() {
  try {
    if (process.env.LICENSES_JSON) {
      return JSON.parse(process.env.LICENSES_JSON);
    }
  } catch (err) {
    console.error("LICENSES_JSON parse hatasi:", err.message);
  }
  return {};
}

async function girisYap() {
  if (!COOKIE) {
    console.error("HATA: ROBLOX_COOKIE ortam degiskeni bos.");
    return;
  }
  try {
    const kullanici = await noblox.setCookie(COOKIE);
    console.log("BASARILI: Giris yapildi ->", kullanici.UserName || kullanici.name || "Bot");
  } catch (err) {
    console.error("HATA: Cookie gecersiz veya suresi dolmus ->", err.message || err);
  }
}

girisYap();

async function discordLogGonder({ hedefKullaniciAdi, hedefUserId, eskiRutbe, yeniRutbe, verenKisi }) {
  if (!WEBHOOK_URL) return;

  const simdi = new Date();
  const saatTr = simdi.toLocaleTimeString("tr-TR", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

  const payload = {
    embeds: [
      {
        title: "Grup Rütbe Güncellendi",
        color: 8912896,
        fields: [
          {
            name: "İşlem Yapılan Kişi",
            value: `${hedefKullaniciAdi} (${hedefUserId})`,
            inline: false
          },
          {
            name: "Eski Rütbe",
            value: eskiRutbe,
            inline: true
          },
          {
            name: "Yeni Rütbe",
            value: yeniRutbe,
            inline: true
          },
          {
            name: "Kim Verdi",
            value: verenKisi || "Bilinmiyor",
            inline: true
          },
          {
            name: "Verilme Saati",
            value: saatTr,
            inline: true
          }
        ],
        timestamp: simdi.toISOString()
      }
    ]
  };

  try {
    await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.error("DISCORD LOG HATASI:", err.message || err);
  }
}

app.post("/verify-license", (req, res) => {
  const { key, placeId } = req.body || {};
  const cleanKey = typeof key === "string" ? key.trim() : "";
  const numPlaceId = Number(placeId);

  if (!cleanKey || !numPlaceId) {
    return res.status(400).json({ valid: false, reason: "Eksik lisans veya PlaceId." });
  }

  const licenses = getLicenses();
  const record = licenses[cleanKey];

  if (!record || record.active !== true) {
    return res.json({ valid: false, reason: "Lisans gecersiz veya iptal edilmis." });
  }

  const allowedPlaces = Array.isArray(record.placeIds) ? record.placeIds.map(Number) : [];
  if (!allowedPlaces.includes(numPlaceId)) {
    return res.json({ valid: false, reason: "Bu lisans bu PlaceId icin tanimli degil." });
  }

  return res.json({ valid: true, reason: "Lisans onaylandi." });
});

app.post("/setrank", async (req, res) => {
  const { sifre, groupId, userId, rank, username, verenKisi } = req.body || {};

  if (!API_SIFRE || sifre !== API_SIFRE) {
    return res.status(401).json({ basarili: false, mesaj: "Sifre yanlis." });
  }

  const gId = Number(groupId);
  const yeniRankNum = Number(rank);
  let uId = Number(userId);
  let hedefAdi = typeof username === "string" && username.trim() !== "" ? username.trim() : "";

  if (!gId || Number.isNaN(yeniRankNum)) {
    return res.status(400).json({ basarili: false, mesaj: "Eksik veya hatali veri." });
  }

  try {
    if ((!uId || Number.isNaN(uId)) && hedefAdi !== "") {
      uId = await noblox.getIdFromUsername(hedefAdi);
    }

    if (!uId || Number.isNaN(uId)) {
      return res.status(400).json({ basarili: false, mesaj: "Gecerli kullanici adi veya userId bulunamadi." });
    }

    if (!hedefAdi) {
      try {
        hedefAdi = await noblox.getUsernameFromId(uId);
      } catch (_) {
        hedefAdi = `UserId: ${uId}`;
      }
    }

    const eskiRankNum = await noblox.getRankInGroup(gId, uId);
    const eskiRole = await noblox.getRole(gId, eskiRankNum);
    const yeniRole = await noblox.getRole(gId, yeniRankNum);

    const eskiRutbeMetni = eskiRole ? `${eskiRole.name} (${eskiRankNum})` : `Rank ${eskiRankNum}`;
    const yeniRutbeMetni = yeniRole ? `${yeniRole.name} (${yeniRankNum})` : `Rank ${yeniRankNum}`;

    await noblox.setRank(gId, uId, yeniRankNum);

    await discordLogGonder({
      hedefKullaniciAdi: hedefAdi,
      hedefUserId: uId,
      eskiRutbe: eskiRutbeMetni,
      yeniRutbe: yeniRutbeMetni,
      verenKisi: verenKisi
    });

    console.log(`RUTBE VERILDI: Grup ${gId} | Kullanici ${hedefAdi} (${uId}) | ${eskiRutbeMetni} -> ${yeniRutbeMetni} | Veren: ${verenKisi}`);
    return res.json({ basarili: true, mesaj: "Rutbe guncellendi." });
  } catch (err) {
    console.error("RUTBE HATASI:", err);
    return res.status(500).json({ basarili: false, mesaj: err.message || "Bilinmeyen hata" });
  }
});

app.get("/", (req, res) => {
  res.send("Render Rank API aktif.");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Sunucu portta calisiyor:", PORT);
});
