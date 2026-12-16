export const WORLD_X = 56;
export const WORLD_Y = 26;
export const WORLD_Z = 56;
export const CHUNK_SIZE = 14; // 56 / 14 = 4x4 chunks = 16 chunks
export const WATER_LEVEL = 9; // Y <= WATER_LEVEL can be water

// Block IDs
export const B = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  SAND: 3,
  STONE: 4,
  WOOD: 5,
  PLANKS: 6,
  LEAVES: 7,
  WATER: 8,
  MOSS_STONE: 9,
  CLAY: 10,
  LILYPAD: 11,
  CRYSTAL: 12,
  LANTERN: 13,
  BEDROCK: 14,
  CORAL_PINK: 15,
  BRICK_RIVER: 16,
  FLOWER_BOX: 17,
};

// Block metadata
export const BLOCK_INFO = {
  [B.AIR]: { name: 'Aire', solid: false, liquid: false, transparent: true },
  [B.GRASS]: { name: 'Césped', solid: true, placeable: true, drop: 'grass', hardness: 0.45, color: '#5cb84d' },
  [B.DIRT]: { name: 'Tierra', solid: true, placeable: true, drop: 'dirt', hardness: 0.4, color: '#8f623d' },
  [B.SAND]: { name: 'Arena de Río', solid: true, placeable: true, drop: 'sand', hardness: 0.35, color: '#e8d493' },
  [B.STONE]: { name: 'Piedra de Río', solid: true, placeable: true, drop: 'stone', hardness: 0.75, color: '#849099' },
  [B.WOOD]: { name: 'Tronco', solid: true, placeable: true, drop: 'wood', hardness: 0.65, color: '#7a5233' },
  [B.PLANKS]: { name: 'Tablones', solid: true, placeable: true, drop: 'planks', hardness: 0.5, color: '#c48f52' },
  [B.LEAVES]: { name: 'Hojas', solid: true, placeable: true, drop: 'leaves', hardness: 0.25, color: '#459e48', transparent: false },
  [B.WATER]: { name: 'Agua', solid: false, liquid: true, transparent: true, color: '#39a8e8' },
  [B.MOSS_STONE]: { name: 'Roca Musgosa', solid: true, placeable: true, drop: 'moss_stone', hardness: 0.7, color: '#5c8a62' },
  [B.CLAY]: { name: 'Arcilla', solid: true, placeable: true, drop: 'clay', hardness: 0.5, color: '#c97b59' },
  [B.LILYPAD]: { name: 'Nenúfar', solid: true, placeable: true, drop: 'lilypad', hardness: 0.2, color: '#47b857', flat: true },
  [B.CRYSTAL]: { name: 'Bloque Cristal', solid: true, placeable: true, drop: 'crystal', hardness: 0.6, color: '#61f0ea', emissive: true },
  [B.LANTERN]: { name: 'Farol de Río', solid: true, placeable: true, drop: 'lantern', hardness: 0.4, color: '#ffd966', emissive: true },
  [B.BEDROCK]: { name: 'Roca Madre', solid: true, placeable: false, unbreakable: true, hardness: 99, color: '#3b4048' },
  [B.CORAL_PINK]: { name: 'Coral Brillante', solid: true, placeable: true, drop: 'coral', hardness: 0.45, color: '#ff7aa8', emissive: true },
  [B.BRICK_RIVER]: { name: 'Ladrillo Nutria', solid: true, placeable: true, drop: 'brick_river', hardness: 0.65, color: '#b56e52' },
  [B.FLOWER_BOX]: { name: 'Bloque Floral', solid: true, placeable: true, drop: 'flower_box', hardness: 0.3, color: '#70c456' },
};

// All inventory items (both placeable blocks and treasures/collectibles)
export const ITEMS = {
  // Blocks
  planks: { id: 'planks', name: 'Tablones', kind: 'block', blockId: B.PLANKS, desc: 'Ideales para construir tu presa y casita.' },
  wood: { id: 'wood', name: 'Tronco', kind: 'block', blockId: B.WOOD, desc: 'Madera resistente del bosque del río.' },
  stone: { id: 'stone', name: 'Piedra de Río', kind: 'block', blockId: B.STONE, desc: 'Piedra sólida para muros y puentes.' },
  sand: { id: 'sand', name: 'Arena', kind: 'block', blockId: B.SAND, desc: 'Arena dorada de las orillas.' },
  grass: { id: 'grass', name: 'Césped', kind: 'block', blockId: B.GRASS, desc: 'Bloque verde y suave del valle.' },
  dirt: { id: 'dirt', name: 'Tierra', kind: 'block', blockId: B.DIRT, desc: 'Tierra fértil para dar forma al terreno.' },
  leaves: { id: 'leaves', name: 'Hojas', kind: 'block', blockId: B.LEAVES, desc: 'Follaje fresco para techos y jardines.' },
  moss_stone: { id: 'moss_stone', name: 'Roca Musgosa', kind: 'block', blockId: B.MOSS_STONE, desc: 'Piedra decorativa con musgo.' },
  clay: { id: 'clay', name: 'Arcilla', kind: 'block', blockId: B.CLAY, desc: 'Arcilla cálida del fondo del río.' },
  brick_river: { id: 'brick_river', name: 'Ladrillo Nutria', kind: 'block', blockId: B.BRICK_RIVER, desc: 'Ladrillos acogedores hechos de arcilla.' },
  lilypad: { id: 'lilypad', name: 'Nenúfar', kind: 'block', blockId: B.LILYPAD, desc: 'Colócalo sobre el agua para saltar.' },
  lantern: { id: 'lantern', name: 'Farol de Río', kind: 'block', blockId: B.LANTERN, desc: 'Ilumina tu madriguera al atardecer.' },
  crystal: { id: 'crystal', name: 'Bloque Cristal', kind: 'block', blockId: B.CRYSTAL, desc: 'Brilla mágicamente bajo el agua y de noche.' },
  coral: { id: 'coral', name: 'Coral Brillante', kind: 'block', blockId: B.CORAL_PINK, desc: 'Decoración marina color rosa.' },
  flower_box: { id: 'flower_box', name: 'Bloque Floral', kind: 'block', blockId: B.FLOWER_BOX, desc: 'Césped lleno de florecitas de colores.' },

  // Treasures & Collectibles
  clam: { id: 'clam', name: 'Almeja Cerrada', kind: 'usable', icon: 'clam', desc: 'Clic derecho o tecla F para abrirla en tu barriga con tu piedrita.' },
  pearl: { id: 'pearl', name: 'Perla Brillante', kind: 'material', icon: 'pearl', desc: 'Tesoro nacarado sacado de una almeja.' },
  golden_pearl: { id: 'golden_pearl', name: 'Perla Dorada', kind: 'material', icon: 'golden_pearl', desc: '¡Súper rara! Brilla como el sol del río.' },
  pebble: { id: 'pebble', name: 'Piedrita Brillante', kind: 'material', icon: 'pebble', desc: 'Las nutrias las coleccionan por su brillo especial.' },
  fish_trout: { id: 'fish_trout', name: 'Trucha Pixel', kind: 'food', icon: 'fish_trout', desc: 'Clic derecho para comerla y ganar turbo al nadar.' },
  fish_gold: { id: 'fish_gold', name: 'Pez Dorado', kind: 'food', icon: 'fish_gold', desc: 'Pez saltarín y reluciente. ¡Da súper velocidad!' },
  fish_blue: { id: 'fish_blue', name: 'Pez Zafiro', kind: 'food', icon: 'fish_blue', desc: 'Pez de aguas profundas. Rellena el aire al máximo.' },
};

export const RECIPES = [
  {
    id: 'craft_planks',
    name: 'Tablones (×4)',
    desc: 'Convierte 1 tronco en 4 tablones para tu presa.',
    cost: { wood: 1 },
    result: { item: 'planks', count: 4 },
  },
  {
    id: 'craft_brick',
    name: 'Ladrillo Nutria (×4)',
    desc: 'Moldea arcilla y piedra en bonitos ladrillos.',
    cost: { clay: 2, stone: 1 },
    result: { item: 'brick_river', count: 4 },
  },
  {
    id: 'craft_lilypad',
    name: 'Nenúfar (×3)',
    desc: 'Crea plataformas flotantes para el río.',
    cost: { leaves: 2, planks: 1 },
    result: { item: 'lilypad', count: 3 },
  },
  {
    id: 'craft_flower_box',
    name: 'Bloque Floral (×2)',
    desc: 'Decora tu jardín con flores pixeladas.',
    cost: { grass: 2, pebble: 1 },
    result: { item: 'flower_box', count: 2 },
  },
  {
    id: 'craft_lantern',
    name: 'Farol de Río (×2)',
    desc: 'Luz cálida para tu madriguera y puentes.',
    cost: { planks: 2, pearl: 1 },
    result: { item: 'lantern', count: 2 },
  },
  {
    id: 'craft_crystal',
    name: 'Bloque Cristal (×2)',
    desc: 'Un cubo luminoso de cristal acuático.',
    cost: { pebble: 3 },
    result: { item: 'crystal', count: 2 },
  },
  {
    id: 'upgrade_fins',
    name: 'Aletas Veloz-Nutria',
    desc: 'Mejora permanente: nadas +35% más rápido y aguantas el doble bajo el agua.',
    cost: { pearl: 2, pebble: 2 },
    upgrade: 'fins',
  },
  {
    id: 'upgrade_stone',
    name: 'Piedra Maestra',
    desc: 'Mejora permanente: picas bloques al doble de velocidad y sacas más perlas doradas.',
    cost: { pearl: 3, fish_gold: 1 },
    upgrade: 'master_stone',
  },
];

export const SAVE_SCHEMA_VERSION = 2;

export const QUALITY_PRESETS = {
  alta: {
    id: 'alta',
    label: 'Alta',
    desktopDpr: 1.5,
    mobileDpr: 1.0,
    fogNear: 28,
    fogFar: 78,
    cameraFar: 135,
    shadows: true,
    particleMult: 1.0,
  },
  media: {
    id: 'media',
    label: 'Media',
    desktopDpr: 1.15,
    mobileDpr: 0.9,
    fogNear: 22,
    fogFar: 56,
    cameraFar: 100,
    shadows: false,
    particleMult: 0.75,
  },
  baja: {
    id: 'baja',
    label: 'Baja',
    desktopDpr: 0.85,
    mobileDpr: 0.75,
    fogNear: 15,
    fogFar: 40,
    cameraFar: 72,
    shadows: false,
    particleMult: 0.45,
  },
};

export const QUESTS = [
  {
    id: 'q_clams',
    title: '¡Clack! Abre 3 Almejas',
    desc: 'Bucea en el río, recoge almejas y usa "Poner / Usar" (Clic Der o R) para abrirlas.',
    stat: 'clamsOpened',
    target: 3,
    rewardText: '+6 Tablones y +1 Piedrita',
    reward: { planks: 6, pebble: 1 },
  },
  {
    id: 'q_talk',
    title: 'Vecinos del Río',
    desc: 'Saluda a tus amigas nutrias Lula (muelle) y Burbujas (laguna) pulsando G o el botón Hablar.',
    stat: 'npcsGreeted',
    target: 2,
    rewardText: '+4 Tablones y +1 Almeja',
    reward: { planks: 4, clam: 1 },
  },
  {
    id: 'q_fish',
    title: 'Pescador Ágil (3 Peces)',
    desc: 'Nada cerca de los peces pixelados y usa "Picar / Atrapar" (Clic Izq o F) para pescarlos.',
    stat: 'fishCaught',
    target: 3,
    rewardText: '+3 Nenúfares y +1 Perla',
    reward: { lilypad: 3, pearl: 1 },
  },
  {
    id: 'q_pebbles',
    title: 'Cazador de Piedritas (4)',
    desc: 'Encuentra 4 piedritas brillantes en las orillas y el fondo de la Laguna.',
    stat: 'pebblesFound',
    target: 4,
    rewardText: '+2 Bloques Cristal',
    reward: { crystal: 2 },
  },
  {
    id: 'q_build1',
    title: 'Arquitecto de Presas (10 bloques)',
    desc: 'Coloca 10 bloques con "Poner / Usar" para ampliar tu muelle, puente o presa.',
    stat: 'blocksPlaced',
    target: 10,
    rewardText: '+8 Tablones y +4 Ladrillos',
    reward: { planks: 8, brick_river: 4 },
  },
  {
    id: 'q_lilypads',
    title: 'Salto por Nenúfares',
    desc: 'Coloca 3 nenúfares sobre el agua para crear tu propio puente flotante.',
    stat: 'lilypadsPlaced',
    target: 3,
    rewardText: '+4 Bloques Florales y +1 Piedrita',
    reward: { flower_box: 4, pebble: 1 },
  },
  {
    id: 'q_craft',
    title: 'Artesano del Río',
    desc: 'Abre la Mochila y Crafteo (tecla E) y fabrica 2 objetos o mejoras.',
    stat: 'itemsCrafted',
    target: 2,
    rewardText: '+2 Faroles de Río y +1 Perla',
    reward: { lantern: 2, pearl: 1 },
  },
  {
    id: 'q_lanterns',
    title: 'Guardián de la Luz',
    desc: 'Ilumina tu madriguera colocando 3 Faroles de Río (¡se ven geniales al Atardecer o de Noche!).',
    stat: 'lanternsPlaced',
    target: 3,
    rewardText: '+3 Bloques Cristal y +1 Perla Dorada',
    reward: { crystal: 3, golden_pearl: 1 },
  },
  {
    id: 'q_rare_fish',
    title: 'Pez de Aguas Profundas',
    desc: 'Atrapa 2 peces raros (Pez Zafiro o Pez Dorado) buceando con Turbo.',
    stat: 'rareFishCaught',
    target: 2,
    rewardText: '+2 Perlas y +6 Ladrillos Nutria',
    reward: { pearl: 2, brick_river: 6 },
  },
  {
    id: 'q_master',
    title: 'Leyenda de NutriaCraft',
    desc: 'Consigue 1 Perla Dorada y coloca un total de 25 bloques en tu mundo.',
    stat: 'masterGoal',
    target: 1,
    rewardText: '¡Corona de Nutria Maestra + 6 Cristales!',
    reward: { crystal: 6, lantern: 4 },
  },
];

export const HOTBAR_SIZE = 9;
