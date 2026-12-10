const express = require("express");
const noblox = require("noblox.js");

const app = express();
app.use(express.json());

const COOKIE = process.env.ROBLOX_COOKIE;
const API_SIFRE = process.env.API_SIFRE;
const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;

async function girisYap() {
  try {
    const kullanici = await noblox.setCookie(COOKIE);
    console.log("BASARILI: Giris yapildi ->", kullanici.UserName);
  } catch (err) {
    console.error("HATA: Cookie gecersiz veya suresi dolmus ->", err);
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

  await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}

app.post("/setrank", async (req, res) => {
  const { sifre, groupId, userId, rank, username, verenKisi } = req.body;

  if (!API_SIFRE || sifre !== API_SIFRE) {
    return res.status(401).json({ basarili: false, mesaj: "Sifre yanlis." });
  }

  if (!groupId || !userId || typeof rank !== "number") {
    return res.status(400).json({ basarili: false, mesaj: "Eksik veya hatali veri." });
  }

  try {
    const gId = Number(groupId);
    const uId = Number(userId);
    const yeniRankNum = Number(rank);

    const eskiRankNum = await noblox.getRankInGroup(gId, uId);
    const eskiRole = await noblox.getRole(gId, eskiRankNum);
    const yeniRole = await noblox.getRole(gId, yeniRankNum);

    const eskiRutbeMetni = eskiRole ? `${eskiRole.name} (${eskiRankNum})` : `Rank ${eskiRankNum}`;
    const yeniRutbeMetni = yeniRole ? `${yeniRole.name} (${yeniRankNum})` : `Rank ${yeniRankNum}`;

    await noblox.setRank(gId, uId, yeniRankNum);

    await discordLogGonder({
      hedefKullaniciAdi: username || `UserId: ${uId}`,
      hedefUserId: uId,
      eskiRutbe: eskiRutbeMetni,
      yeniRutbe: yeniRutbeMetni,
      verenKisi: verenKisi
    });

    console.log(`RUTBE VERILDI: Grup ${gId} | Kullanici ${uId} | ${eskiRutbeMetni} -> ${yeniRutbeMetni} | Veren: ${verenKisi}`);
    return res.json({ basarili: true, mesaj: "Rutbe guncellendi." });
  } catch (err) {
    console.error("RUTBE HATASI:", err);
    return res.status(500).json({ basarili: false, mesaj: err.message });
  }
});

app.get("/", (req, res) => {
  res.send("Render Rank API aktif.");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Sunucu portta calisiyor:", PORT);
});
