// Everything personal lives here. Edit, save, reload the page.
window.CONFIG = {
  name: "ShangShang",
  nameHanzi: "杉杉",
  title: "Birthday Adventure",
  greeting: "Happy Birthday",
  greetingHanzi: "生日快乐",  // traditional characters: 生日快樂
  from: "",                 // for example "Love from ..."

  // Cheered-up monsters drop these in this order. Healthy ones charge the red name power-up.
  foods: [
    { id: "apple", icon: "🍎", zh: "苹果", pinyin: "píng guǒ", healthy: true },
    { id: "candy", icon: "🍬", zh: "糖果", pinyin: "táng guǒ" },
    { id: "carrot", icon: "🥕", zh: "胡萝卜", pinyin: "hú luó bo", healthy: true },
    { id: "banana", icon: "🍌", zh: "香蕉", pinyin: "xiāng jiāo", healthy: true },
    { id: "chicken", icon: "🍗", zh: "炸鸡", pinyin: "zhá jī" },
    { id: "strawberry", icon: "🍓", zh: "草莓", pinyin: "cǎo méi", healthy: true },
    { id: "broccoli", icon: "🥦", zh: "西兰花", pinyin: "xī lán huā", healthy: true },
  ],

  // Family recordings replace the device's voice, one file per word, e.g. apple: "audio/apple.m4a".
  // Words: name, power, birthday, n1 n2 n3 n4 n5, and the food ids above.
  recordings: {},
};
