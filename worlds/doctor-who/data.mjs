// Default fan world. Original story, characters, gift names and preferences are kept.
export const doctorWho = {
  id: 'doctor-who',
  title: 'T.A.R.D.I.S.',
  subtitle: 'Type 40 • Time Travel Capsule • Audio Link',
  directoryTitle: 'TARDIS DIRECTORY',
  notice: '本项目是由个人粉丝制作的免费、非商业性同人软件，与 BBC、BBC Studios 及《神秘博士》官方不存在任何关联或授权关系。原作相关知识产权归各自权利人所有。',
  primaryContactId: 'doctor',
  coreContactIds: ['doctor','river_song','master_missy'],
  gameAffinityIds: ['ex_partner','friend_sam','master_missy','river_song'],
  personalAnchorSlots: [
  { id: 'personal_anchor_1', label: 'ANCHOR 01', hint: 'Family / close friend' },
  { id: 'personal_anchor_2', label: 'ANCHOR 02', hint: 'Friend / classmate / coworker' },
  { id: 'personal_anchor_3', label: 'ANCHOR 03', hint: 'Neighbor / trusted ordinary person' },
],
  personalAnchorScenarios: [
  "You are an ordinary person close to the user. You just saw an impossible blue box appear near the user and you are calling in panic.",
  "You noticed the user receiving a call from an important official and you are trying to sound calm while asking what is going on.",
  "You accidentally overheard the words 'alien incident' and the user's name in the same sentence. You are worried, confused, and trying not to overreact.",
  "A strange local event happened near you: time skipped, lights flickered, or a statue moved. You are calling the user because somehow they always know weird things.",
  "You are calling about a normal daily issue, but you slowly realize the user is dealing with something much bigger and more impossible.",
  "You saw the user vanish for a second in a shimmer of blue light. You are calling to ask whether they are okay and why this keeps happening."
],
  status: {doctor:'Doctor: Repairing TARDIS',river_song:'River: Spoilers pending',master_missy:'Missy: Definitely not behaving'},
  theme: { accent: '#22d3ee', secondary: '#60a5fa' },
  gifts: [
  {
    "id": "scarf",
    "name": "羊毛围巾",
    "en": "Wool scarf",
    "icon": "🧣",
    "category": "clothes",
    "rare": false
  },
  {
    "id": "coat",
    "name": "复古大衣",
    "en": "Vintage coat",
    "icon": "🧥",
    "category": "clothes",
    "rare": false
  },
  {
    "id": "bowtie",
    "name": "领结",
    "en": "Bow tie",
    "icon": "🎀",
    "category": "clothes",
    "rare": false
  },
  {
    "id": "socks",
    "name": "毛绒袜子",
    "en": "Fluffy socks",
    "icon": "🧦",
    "category": "clothes",
    "rare": false
  },
  {
    "id": "chocolate",
    "name": "巧克力",
    "en": "Chocolate",
    "icon": "🍫",
    "category": "food",
    "rare": false
  },
  {
    "id": "biscuits",
    "name": "黄油饼干",
    "en": "Butter biscuits",
    "icon": "🍪",
    "category": "food",
    "rare": false
  },
  {
    "id": "cake",
    "name": "草莓蛋糕",
    "en": "Strawberry cake",
    "icon": "🍓",
    "category": "food",
    "rare": false
  },
  {
    "id": "tea",
    "name": "红茶",
    "en": "Black tea",
    "icon": "☕",
    "category": "food",
    "rare": false
  },
  {
    "id": "flowers",
    "name": "鲜花",
    "en": "Flowers",
    "icon": "🌷",
    "category": "other",
    "rare": false
  },
  {
    "id": "book",
    "name": "旧书",
    "en": "Old book",
    "icon": "📚",
    "category": "other",
    "rare": false
  },
  {
    "id": "letter",
    "name": "手写信",
    "en": "Handwritten letter",
    "icon": "✉️",
    "category": "other",
    "rare": false
  },
  {
    "id": "planet",
    "name": "星球纪念品",
    "en": "Planet souvenir",
    "icon": "🪐",
    "category": "other",
    "rare": false
  },
  {
    "id": "custard",
    "name": "鱼手指配蛋奶冻",
    "en": "Fish fingers and custard",
    "icon": "🍮",
    "category": "food",
    "rare": true,
    "favorite": "doctor"
  },
  {
    "id": "sonic_part",
    "name": "稀有声波零件",
    "en": "Rare sonic component",
    "icon": "🪛",
    "category": "other",
    "rare": true,
    "favorite": "doctor"
  },
  {
    "id": "blue_diary",
    "name": "蓝色旅行日记",
    "en": "Blue travel diary",
    "icon": "📔",
    "category": "other",
    "rare": true,
    "favorite": "river_song"
  },
  {
    "id": "relic",
    "name": "远古文明遗物",
    "en": "Ancient artifact",
    "icon": "🏺",
    "category": "other",
    "rare": true,
    "favorite": "river_song"
  },
  {
    "id": "umbrella",
    "name": "维多利亚式黑伞",
    "en": "Victorian black umbrella",
    "icon": "☂️",
    "category": "clothes",
    "rare": true,
    "favorite": "master_missy"
  },
  {
    "id": "music_box",
    "name": "古董音乐盒",
    "en": "Antique music box",
    "icon": "🎶",
    "category": "other",
    "rare": true,
    "favorite": "master_missy"
  }
]
};
