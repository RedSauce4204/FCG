/* ===========================================================
   characters.js — roster data.
   Stylized PARODY icons (not real names) inspired by football
   legends. Each has distinct stats + a signature ball skill and
   a super tied to a real football technique.
   =========================================================== */
(function () {
  "use strict";
  const FCG = (window.FCG = window.FCG || {});

  // stats are on a 1..10 scale; converted to physics multipliers in fighter.js
  FCG.CHARACTERS = [
    {
      id: "pulga",
      name: "LA PULGA",
      nick: "The Flea",
      country: "Argentina",
      flag: "🇦🇷",
      number: 10,
      hairStyle: "short",
      colors: { jersey: "#5fbff9", jerseyAlt: "#ffffff", shorts: "#1b3a6b", skin: "#e8b98f", hair: "#3a2a1a", sock: "#ffffff", accent: "#5fbff9" },
      stats: { speed: 10, power: 5, defense: 6, weight: 4, jump: 8 },
      skill: { name: "Magic Left", type: "curve", dmg: 12, color: "#5fbff9" },
      super: { name: "LA PAUSA", type: "homing", dmg: 34, color: "#5fbff9" },
      bio: "Impossibly quick. Weaves through defenders and bends the ball like magic.",
      taunt: "Vamos!",
    },
    {
      id: "phenom",
      name: "THE PHENOM",
      nick: "CR-Sete",
      country: "Portugal",
      flag: "🇵🇹",
      number: 7,
      hairStyle: "short",
      colors: { jersey: "#8b0014", jerseyAlt: "#0a7d3c", shorts: "#ffffff", skin: "#d9a878", hair: "#1a1410", sock: "#8b0014", accent: "#0a7d3c" },
      stats: { speed: 7, power: 9, defense: 6, weight: 6, jump: 10 },
      skill: { name: "Knuckleball", type: "rocket", dmg: 15, color: "#ffd23f" },
      super: { name: "SIUUU BOMB", type: "meteor", dmg: 38, color: "#ffd23f" },
      bio: "An athletic freak. Hangs in the air for impossible leaping headers.",
      taunt: "SIUUU!",
    },
    {
      id: "orei",
      name: "O REI",
      nick: "The King",
      country: "Brazil",
      flag: "🇧🇷",
      number: 10,
      hairStyle: "curly",
      colors: { jersey: "#ffd23f", jerseyAlt: "#2fa84f", shorts: "#1b3a8b", skin: "#7a4a2b", hair: "#101010", sock: "#ffffff", accent: "#2fa84f" },
      stats: { speed: 7, power: 8, defense: 7, weight: 6, jump: 8 },
      skill: { name: "Bicycle Kick", type: "lob", dmg: 16, color: "#2fa84f" },
      super: { name: "JOGO BONITO", type: "volley", dmg: 36, color: "#ffd23f" },
      bio: "The complete artist. The bicycle kick is his signature masterpiece.",
      taunt: "Beautiful!",
    },
    {
      id: "golden",
      name: "GOLDEN BOY",
      nick: "El Pibe",
      country: "Argentina",
      flag: "🇦🇷",
      number: 10,
      hairStyle: "curly",
      colors: { jersey: "#7fd0ff", jerseyAlt: "#ffffff", shorts: "#0c2a5b", skin: "#caa078", hair: "#2a1a10", sock: "#0c2a5b", accent: "#7fd0ff" },
      stats: { speed: 9, power: 6, defense: 5, weight: 5, jump: 7 },
      skill: { name: "Hand of God", type: "low", dmg: 13, color: "#ffd23f" },
      super: { name: "GOAL OF THE CENTURY", type: "dribble", dmg: 35, color: "#7fd0ff" },
      bio: "A trickster genius. Impossible to read, dances past anyone.",
      taunt: "Genio!",
    },
    {
      id: "maestro",
      name: "LE MAESTRO",
      nick: "Zizou",
      country: "France",
      flag: "🇫🇷",
      number: 10,
      hairStyle: "bald",
      colors: { jersey: "#1d3fb0", jerseyAlt: "#ffffff", shorts: "#ffffff", skin: "#d2a87e", hair: "#3a3026", sock: "#8b1020", accent: "#e23b4e" },
      stats: { speed: 7, power: 8, defense: 8, weight: 7, jump: 6 },
      skill: { name: "Roulette", type: "reflect", dmg: 12, color: "#1d6fff" },
      super: { name: "COUP DE BOULE", type: "headbutt", dmg: 40, color: "#e23b4e" },
      bio: "Elegant and ice-cold. Spins out of trouble — and never forgets an insult.",
      taunt: "Magnifique.",
    },
    {
      id: "panzer",
      name: "DER PANZER",
      nick: "Die Mauer",
      country: "Germany",
      flag: "🇩🇪",
      number: 5,
      hairStyle: "buzz",
      colors: { jersey: "#ffffff", jerseyAlt: "#101010", shorts: "#101010", skin: "#e0b48f", hair: "#caa05a", sock: "#101010", accent: "#d4af37" },
      stats: { speed: 5, power: 10, defense: 10, weight: 10, jump: 5 },
      skill: { name: "Steel Header", type: "charge", dmg: 18, color: "#d4af37" },
      super: { name: "BLITZKRIEG", type: "blitz", dmg: 42, color: "#d4af37" },
      bio: "An immovable wall and an unstoppable force. Slow, but hits like a truck.",
      taunt: "Jawohl!",
    },
  ];

  FCG.getCharacter = (id) => FCG.CHARACTERS.find((c) => c.id === id) || FCG.CHARACTERS[0];

  // Arcade ladder order (for single-player career)
  FCG.LADDER = ["golden", "orei", "maestro", "panzer", "pulga", "phenom"];

  // Stage themes cycled per fight
  FCG.STAGES = [
    { name: "AZTECA NIGHT",  sky: ["#0a1430", "#1d2b55"], grass: "#1f7a3a", crowd: "#3a4a7a", lights: true },
    { name: "MARACANÃ",      sky: ["#102a1a", "#1f6b3a"], grass: "#27913f", crowd: "#d8c84a", lights: false },
    { name: "WEMBLEY DUSK",  sky: ["#2a1838", "#6b3a5a"], grass: "#2a7a44", crowd: "#9aa6c8", lights: true },
    { name: "BERNABÉU",      sky: ["#0c1226", "#243a6b"], grass: "#23843c", crowd: "#e6ecff", lights: true },
    { name: "LA BOMBONERA",  sky: ["#1a2244", "#3a5aa0"], grass: "#1e8a3c", crowd: "#f2d34a", lights: true },
    { name: "ALLIANZ SNOW",  sky: ["#20354f", "#4a6a8f"], grass: "#2a8a46", crowd: "#d0202a", lights: true },
  ];
})();
