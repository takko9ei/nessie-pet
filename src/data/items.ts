export const rarityLabels = {
  charm: "挂件",
  heirloom: "传家宝",
  mythic: "通用传家宝",
} as const;

export type Rarity = keyof typeof rarityLabels;

export const items = [
  { id: "nessy", name: "尼斯挂件", sub: "武器挂件", rarity: "charm", description: "湖里那只小水怪的迷你版，挂在枪上刚刚好。" },
  { id: "long-john-nessy", name: "海盗尼斯", sub: "武器挂件", rarity: "charm", description: "戴着骷髅船长帽的尼斯，提着一桶南瓜糖。" },
  { id: "patchwork-nessy", name: "补丁尼斯", sub: "武器挂件", rarity: "charm", description: "身上缝着补丁的尼斯，胸前是天蓝色布贴，背上还有一块格纹。" },
  { id: "emperor-nessy-xiv", name: "尼斯皇帝十四世", sub: "武器挂件", rarity: "charm", description: "通体金黄、头戴皇冠的尼斯，十四世。" },
  { id: "sushi-nessie", name: "寿司尼斯", sub: "武器挂件", rarity: "charm", description: "三文鱼寿司造型的尼斯，系着海苔带。" },
  { id: "mozambique-here", name: "莫桑比克在此", sub: "武器挂件", rarity: "charm", description: "迷你莫桑比克挂件。莫桑比克在此，没错。" },
  { id: "hopes-dusk", name: "希望之暮", sub: "恶灵 · 苦无", rarity: "heirloom", description: "黑色苦无，刃口泛着紫光，柄上刻着 QUIETO。" },
  { id: "ravens-bite", name: "渡鸦之咬", sub: "寻血猎犬 · 战斧", rarity: "heirloom", description: "饰有渡鸦的战斧，斧刃泛着红光。" },
  { id: "shock-sticks", name: "电击棒", sub: "命脉 · 除颤鼓棒", rarity: "heirloom", description: "一对除颤器鼓棒，红白配色，挥起来带电火花。" },
  { id: "boxing-gloves", name: "拳击手套", sub: "探路者 · 拳击手套", rarity: "heirloom", description: "蓝色拳击手套，手背的小屏幕会显示表情。" },
  { id: "butterfly-knife", name: "蝴蝶刀", sub: "动力小子 · 蝴蝶刀", rarity: "heirloom", description: "刀柄里装着一管兴奋剂，绿莹莹的。" },
  { id: "death-hammer", name: "死亡之锤", sub: "侵蚀 · 战锤", rarity: "heirloom", description: "锤头背面是骷髅，挥动时漏出诺克斯毒气。" },
  { id: "dead-mans-curve", name: "亡者之镰", sub: "亡灵 · 镰刀", rarity: "heirloom", description: "可以伸缩的镰刀，刀刃泛着炽橙色的光。" },
  { id: "problem-solver", name: "问题解决者", sub: "兰帕特 · 电动扳手", rarity: "heirloom", description: "电动扳手，尾巴上还装了一罐糖球机。" },
  { id: "suzaku", name: "朱雀", sub: "瓦尔基里 · 长枪", rarity: "heirloom", description: "日本枪，枪刃上刻着朱雀纹样。" },
  { id: "buster-sword-r5", name: "破坏大剑 R5", sub: "通用传家宝", rarity: "mythic", description: "宽刃大剑，剑格附近有两颗发光的魔晶石。" },
] as const satisfies readonly {
  id: string;
  name: string;
  sub: string;
  rarity: Rarity;
  description: string;
}[];

export type Item = (typeof items)[number];
export type ItemId = Item["id"];
