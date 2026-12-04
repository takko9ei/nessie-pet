export const rarityLabels = {
  common: "普通",
  rare: "稀有",
  epic: "史诗",
} as const;

export type Rarity = keyof typeof rarityLabels;

export const items = [
  { id: "marble", name: "玻璃弹珠", icon: "🔵", rarity: "common", description: "滚得挺快，最后还是滚进了湖里。" },
  { id: "coin", name: "旧硬币", icon: "🪙", rarity: "common", description: "面值看不清，买一口湖水应该够。" },
  { id: "shell", name: "贝壳", icon: "🐚", rarity: "common", description: "贴着听是水声，毕竟刚从水里拿出来。" },
  { id: "pebble", name: "扁鹅卵石", icon: "🪨", rarity: "common", description: "打水漂的终点站，正反面都磨圆了。" },
  { id: "button", name: "蓝纽扣", icon: "🔘", rarity: "common", description: "缝上还能用，缺的是那件衣服。" },
  { id: "spoon", name: "小茶匙", icon: "🥄", rarity: "common", description: "舀了半天，湖水没见少。" },
  { id: "bottle", name: "漂流瓶", icon: "🍾", rarity: "rare", description: "卷着一张纸，上面写着「瓶子请回收」。" },
  { id: "clip", name: "湖藻发卡", icon: "🌿", rarity: "rare", description: "能夹住三根头发，第四根得自己想办法。" },
  { id: "whistle", name: "陶瓷哨子", icon: "🐦", rarity: "rare", description: "在湖底吹不响，安静得很有职业道德。" },
  { id: "sand", name: "星星沙", icon: "✨", rarity: "rare", description: "一小撮擦鞋就亮的沙，记得先脱鞋。" },
  { id: "key", name: "沉船钥匙", icon: "🗝️", rarity: "epic", description: "船找着了，门已经开了。还是把钥匙带回来了。" },
  { id: "moonstone", name: "月光石", icon: "🌙", rarity: "epic", description: "半夜会发光。白天放窗边，也省不了多少电。" },
] as const satisfies readonly { id: string; name: string; icon: string; rarity: Rarity; description: string }[];

export type Item = typeof items[number];
export type ItemId = Item["id"];
