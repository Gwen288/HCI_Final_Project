import { EnemySpriteKey, resolveEnemySpriteKey } from '../data/gameData';
import { CharacterId, EnemyDef } from '../types/game';

export type EnemyEntranceStyle = 'swoop_sky' | 'stalk_edge' | 'march_path' | 'spring_brush';

export type WingedFlightStage = 'flying' | 'braking' | 'touchdown' | 'folding' | 'idle';

export interface EnemyEntranceFrame {
  style: EnemyEntranceStyle;
  spriteKey: EnemySpriteKey;
  phase: 'entering' | 'settled';
  progress: number;
  offsetX: number;
  offsetBottom: number;
  jumpPx: number;
  scale: number;
  opacity: number;
  facing: 'left' | 'right';
  stridePhase: number;
  leanDeg: number;
  settled: boolean;
  flightStage?: WingedFlightStage;
  wingBeatRad?: number;
  wingAmplitude?: number;
  wingFoldProgress?: number;
  legExtension?: number;
  settleCompression?: number;
  headTurnDeg?: number;
  spriteBlend?: number;
}

export interface EncounterDialogueBeat {
  speaker: string;
  line: string;
  subline?: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export function getEnemyEntranceStyle(visualType: string): EnemyEntranceStyle {
  const spriteKey = resolveEnemySpriteKey(visualType);
  if (spriteKey === 'owl' || spriteKey === 'flame_drake' || spriteKey === 'hooded_wraith') {
    return 'swoop_sky';
  }
  if (
    spriteKey === 'wolf' ||
    spriteKey === 'fiery_boar' ||
    spriteKey === 'rune_beast' ||
    spriteKey === 'lavender_stag' ||
    spriteKey === 'spider' ||
    spriteKey === 'crystal_scorpion'
  ) {
    return 'stalk_edge';
  }
  if (spriteKey === 'guardian' || spriteKey === 'swamp_horror') {
    return 'march_path';
  }
  return 'spring_brush';
}

export function getEnemyEntranceDurationMs(visualType: string): number {
  const spriteKey = resolveEnemySpriteKey(visualType);
  if (spriteKey === 'owl' || spriteKey === 'flame_drake') {
    return 2150;
  }
  const style = getEnemyEntranceStyle(visualType);
  switch (style) {
    case 'swoop_sky':
      return 1250;
    case 'stalk_edge':
      return 920;
    case 'march_path':
      return 1120;
    case 'spring_brush':
    default:
      return 880;
  }
}

export function evaluateEnemyEntranceFrame(
  visualType: string,
  elapsedMs: number
): EnemyEntranceFrame {
  const spriteKey = resolveEnemySpriteKey(visualType);
  const style = getEnemyEntranceStyle(visualType);
  const durationMs = getEnemyEntranceDurationMs(visualType);
  const p = clamp01(Math.max(0, elapsedMs) / durationMs);
  const eased = easeOutCubic(p);
  const remaining = 1 - eased;

  if (p >= 1) {
    const isWinged = spriteKey === 'owl' || spriteKey === 'flame_drake';
    return {
      style,
      spriteKey,
      phase: 'settled',
      progress: 1,
      offsetX: 0,
      offsetBottom: 0,
      jumpPx: 0,
      scale: 1,
      opacity: 1,
      facing: 'left',
      stridePhase: 0,
      leanDeg: 0,
      settled: true,
      ...(isWinged
        ? {
            flightStage: 'idle' as const,
            wingBeatRad: 0,
            wingAmplitude: 0,
            wingFoldProgress: 1,
            legExtension: 1,
            settleCompression: 0,
            headTurnDeg: 0,
            spriteBlend: 1,
          }
        : {}),
    };
  }

  if (style === 'swoop_sky') {
    const isWinged = spriteKey === 'owl' || spriteKey === 'flame_drake';
    if (isWinged) {
      // 4-stage continuous flight-to-landing sequence:
      // 0.00..0.56 flying -> 0.56..0.78 braking & leg extension -> 0.78..0.86 touchdown settle -> 0.86..1.00 wing fold & idle
      if (p < 0.56) {
        const fp = p / 0.56;
        const glideEase = 1 - Math.pow(1 - fp, 1.65);
        const wingBeatRad = fp * Math.PI * 10;
        const wingHeavePx = Math.sin(wingBeatRad) * 4.5;
        const sCurveTurn = Math.sin(fp * Math.PI * 1.25) * 4.2;
        return {
          style,
          spriteKey,
          phase: 'entering',
          progress: p,
          offsetX: (1 - glideEase) * 36 + 8 * (1 - fp) + sCurveTurn,
          offsetBottom: (1 - glideEase) * 28 + 5 * (1 - fp),
          jumpPx: wingHeavePx + Math.sin(fp * Math.PI) * 5,
          scale: 0.64 + glideEase * 0.24,
          opacity: Math.min(1, 0.15 + fp * 2.2),
          facing: 'left',
          stridePhase: Math.sin(wingBeatRad),
          leanDeg: -13 + fp * 4 + Math.cos(wingBeatRad) * 2.5,
          settled: false,
          flightStage: 'flying',
          wingBeatRad,
          wingAmplitude: 0.92,
          wingFoldProgress: 0,
          legExtension: 0.1,
          settleCompression: 0,
          headTurnDeg: -4,
          spriteBlend: 0,
        };
      }

      if (p < 0.78) {
        const bp = (p - 0.56) / 0.22;
        const brakeEase = easeOutCubic(bp);
        const wingBeatRad = Math.PI * 10 + bp * Math.PI * 5.2;
        return {
          style,
          spriteKey,
          phase: 'entering',
          progress: p,
          offsetX: (1 - brakeEase) * 8,
          offsetBottom: (1 - brakeEase) * 5,
          jumpPx: Math.sin(wingBeatRad) * 2.5 * (1 - bp * 0.6),
          scale: 0.88 + brakeEase * 0.12,
          opacity: 1,
          facing: 'left',
          stridePhase: Math.sin(wingBeatRad) * (1 - bp * 0.3),
          leanDeg: -9 + brakeEase * 18, // flare upward to brake
          settled: false,
          flightStage: 'braking',
          wingBeatRad,
          wingAmplitude: 1.0 - bp * 0.18,
          wingFoldProgress: 0,
          legExtension: 0.1 + brakeEase * 0.9, // extend talons/legs toward landing surface
          settleCompression: 0,
          headTurnDeg: -2 + bp * 2,
          spriteBlend: 0,
        };
      }

      if (p < 0.86) {
        const tp = (p - 0.78) / 0.08;
        const crouch = Math.sin(tp * Math.PI);
        const wingBeatRad = Math.PI * 15.2 + tp * Math.PI * 1.1;
        return {
          style,
          spriteKey,
          phase: 'entering',
          progress: p,
          offsetX: 0,
          offsetBottom: 0,
          jumpPx: 0,
          scale: 1,
          opacity: 1,
          facing: 'left',
          stridePhase: 0,
          leanDeg: 9 * (1 - tp),
          settled: false,
          flightStage: 'touchdown',
          wingBeatRad,
          wingAmplitude: 0.82 * (1 - tp * 0.7),
          wingFoldProgress: tp * 0.35,
          legExtension: 1,
          settleCompression: crouch,
          headTurnDeg: 0,
          spriteBlend: 0,
        };
      }

      // 0.86..1.00: wings fold smoothly against body and cross-blend into grounded sprite + subtle head turn
      const foldP = (p - 0.86) / 0.14;
      const foldEase = easeOutCubic(foldP);
      const spriteBlend = clamp01((foldP - 0.15) / 0.65);
      return {
        style,
        spriteKey,
        phase: 'entering',
        progress: p,
        offsetX: 0,
        offsetBottom: 0,
        jumpPx: 0,
        scale: 1,
        opacity: 1,
        facing: 'left',
        stridePhase: 0,
        leanDeg: 0,
        settled: false,
        flightStage: 'folding',
        wingBeatRad: Math.PI * 16.3,
        wingAmplitude: 0.24 * (1 - foldEase),
        wingFoldProgress: 0.35 + foldEase * 0.65,
        legExtension: 1,
        settleCompression: (1 - foldEase) * 0.15,
        headTurnDeg: Math.sin(foldP * Math.PI) * -7,
        spriteBlend,
      };
    }

    // Spectral wraith glides smoothly down from mist
    const swoopArc = Math.sin(p * Math.PI) * 14;
    return {
      style,
      spriteKey,
      phase: 'entering',
      progress: p,
      offsetX: remaining * 30,
      offsetBottom: remaining * 26,
      jumpPx: swoopArc,
      scale: 0.72 + eased * 0.28,
      opacity: Math.min(1, 0.18 + p * 1.45),
      facing: 'left',
      stridePhase: Math.sin(p * Math.PI * 5) * (1 - p * 0.4),
      leanDeg: -12 * remaining,
      settled: false,
    };
  }

  if (style === 'stalk_edge') {
    // Dire Wolf bounds rapidly from off-trail cover with agile strides
    const boundHop = Math.abs(Math.sin(p * Math.PI * 2.5)) * 12 * remaining;
    return {
      style,
      spriteKey,
      phase: 'entering',
      progress: p,
      offsetX: remaining * 28,
      offsetBottom: remaining * -2.5,
      jumpPx: boundHop,
      scale: 0.84 + eased * 0.16,
      opacity: Math.min(1, 0.25 + p * 1.5),
      facing: 'left',
      stridePhase: Math.sin(p * Math.PI * 6) * (1 - p * 0.25),
      leanDeg: -9 * remaining,
      settled: false,
    };
  }

  if (style === 'march_path') {
    // Stone Guardian / Sovereign marches heavily down the road from ahead
    return {
      style,
      spriteKey,
      phase: 'entering',
      progress: p,
      offsetX: remaining * 10,
      offsetBottom: remaining * 16,
      jumpPx: Math.abs(Math.sin(p * Math.PI * 4)) * 5 * remaining,
      scale: 0.64 + eased * 0.36,
      opacity: Math.min(1, 0.35 + p * 1.3),
      facing: 'left',
      stridePhase: Math.sin(p * Math.PI * 4) * (1 - p * 0.2),
      leanDeg: Math.sin(p * Math.PI * 4) * 3 * remaining,
      settled: false,
    };
  }

  // spring_brush: Mushroom Fiend springs out onto the trail from trailside undergrowth
  return {
    style,
    spriteKey,
    phase: 'entering',
    progress: p,
    offsetX: remaining * 22,
    offsetBottom: remaining * -1.8,
    jumpPx: Math.sin(p * Math.PI) * 26,
    scale: 0.78 + eased * 0.22,
    opacity: Math.min(1, 0.3 + p * 1.4),
    facing: 'left',
    stridePhase: Math.sin(p * Math.PI * 4) * remaining,
    leanDeg: -7 * remaining,
    settled: false,
  };
}

const REGION_TAG: Record<0 | 1 | 2 | 3, string> = {
  0: 'Mossvale canopy',
  1: 'hollow waters',
  2: 'sandstone ridge',
  3: 'starlit summit',
};

const REGION_PROSE_NAME: Record<0 | 1 | 2 | 3, string> = {
  0: 'Whispering Wilds',
  1: 'Mossbridge',
  2: 'Emberfall Ruins',
  3: 'Moonveil Highlands',
};

export type EncounterFlowPhase =
  | 'approaching'
  | 'player_speaks'
  | 'enemy_speaks'
  | 'decision'
  | 'inspect';

export interface EncounterConversation {
  playerSpeaker: string;
  playerLine: string;
  playerSubline: string;
  enemySpeaker: string;
  enemyLine: string;
  enemySubline: string;
  enemyVoiceKey: EnemySpriteKey;
  repeatSummary: string;
  playerReadMs: number;
  enemyReadMs: number;
}

const CHARACTER_NAMES: Record<CharacterId, string> = {
  kaelen: 'Kaelen',
  lyra: 'Lyra',
  orin: 'Orin',
};

export function getEncounterConversation(params: {
  characterId: CharacterId;
  locationIndex: 0 | 1 | 2 | 3;
  enemy: EnemyDef;
  enemySlot: 1 | 2 | 3;
}): EncounterConversation {
  const { characterId, locationIndex, enemy, enemySlot } = params;
  const spriteKey = resolveEnemySpriteKey(enemy.visualType);
  const regionName = REGION_PROSE_NAME[locationIndex];
  const place = REGION_TAG[locationIndex];

  let playerLine = '';
  let playerSubline = '';

  if (characterId === 'kaelen') {
    playerSubline = 'Pathwarden · Steadying breath on the trail';
    if (enemySlot === 3) {
      playerLine =
        spriteKey === 'guardian'
          ? `Easy, sentinel—I came through ${regionName} to relight the Waystone, not linger.`
          : `Hold your ground if you must, ${enemy.name}, but this path stays open.`;
    } else if (enemySlot === 2) {
      playerLine =
        spriteKey === 'wolf'
          ? `I spot your pack's tracks across ${regionName}—step back from that relic cache.`
          : `Step back from the trail, ${enemy.name}; I've walked too far through ${regionName} to turn around.`;
    } else {
      playerLine =
        spriteKey === 'owl'
          ? `I heard your wings above the ${place}—show yourself cleanly!`
          : spriteKey === 'mushroom'
          ? `Spore-fiend on the path... stay clear of my boots and we won't clash.`
          : `Easy now—my strides through ${regionName} are steady, and I'm passing through.`;
    }
  } else if (characterId === 'lyra') {
    playerSubline = 'Blade-Archer · Hand poised by quiver';
    if (enemySlot === 3) {
      playerLine =
        spriteKey === 'guardian'
          ? `Save the stone sermon for someone slower—that ${regionName} Waystone is mine to clear.`
          : `You picked a loud spot to block the ${place}, ${enemy.name}. Ready when you are.`;
    } else if (enemySlot === 2) {
      playerLine =
        spriteKey === 'wolf'
          ? `Snarling across the ${place} won't keep that chest guarded for long, hunter.`
          : `Out of the brush, ${enemy.name}—one clean volley clears ${regionName}'s road.`;
    } else {
      playerLine =
        spriteKey === 'owl'
          ? `Gliding in from the high boughs? My aim tracks faster than wings.`
          : spriteKey === 'mushroom'
          ? `Hissing caps in ${regionName}? Keep your spores where I can see them!`
          : `Eyes sharp! Either clear the trail ahead or test my pace.`;
    }
  } else {
    playerSubline = 'Mystic Scholar · Lantern rune aglow';
    if (enemySlot === 3) {
      playerLine =
        spriteKey === 'guardian'
          ? `Old stone remembers oath-keepers—bear witness to the lantern-energy carried from ${regionName}.`
          : `Stand calmly, ${enemy.name}; the ${place} asks for resolve, not mindless fury.`;
    } else if (enemySlot === 2) {
      playerLine =
        spriteKey === 'wolf'
          ? `Wild instinct in ${regionName} still answers calm focus—release the relic trail without folly.`
          : `Every ward in ${regionName} yields to measured Energy, ${enemy.name}. Yield the pass.`;
    } else {
      playerLine =
        spriteKey === 'owl'
          ? `Watcher of the ${place}, weigh our lantern before diving blindly.`
          : spriteKey === 'mushroom'
          ? `Volatile spores along the stones—keep your distance while I measure the path.`
          : `Peace or trial, ${enemy.name}—my steps have earned safe passage through ${regionName}.`;
    }
  }

  let enemyLine = '';
  let enemySubline = '';

  if (spriteKey === 'owl') {
    enemySubline = `Sweeping down from the ${place} canopy`;
    enemyLine =
      enemySlot === 3
        ? `No stride goes unmeasured above ${regionName}. Bring ${enemy.requiredCells} Energy Cells—or yield the Waystone!`
        : enemySlot === 2
        ? `Sharp talons guard the relic hollow! Only a traveler bearing ${enemy.requiredCells} Cells crosses unchallenged.`
        : `Keen eyes saw you miles back beneath the ${place}. Prove your pace is worth the road!`;
  } else if (spriteKey === 'wolf') {
    enemySubline = `Prowling low along the ${place} edge`;
    enemyLine =
      enemySlot === 3
        ? `Your scent stops here at the ${regionName} crest. Stand with ${enemy.requiredCells} Energy Cells or scatter!`
        : enemySlot === 2
        ? `That sealed chest rests within pack territory! Show ${enemy.requiredCells} Cells or slip into the brush!`
        : `Braver voices than yours echoed down the ${place} before running dry of breath.`;
  } else if (spriteKey === 'guardian') {
    enemySubline = `Blocking the ${regionName} stoneway`;
    enemyLine =
      enemySlot === 3
        ? `Ancient pillars test every herald of ${regionName}. Answer my trial with ${enemy.requiredCells} Energy Cells.`
        : enemySlot === 2
        ? `No relic leaves these stones unweighed. Prove ${enemy.requiredCells} Cells of resolve, Walker.`
        : `Halt, traveler of the ${place}. Ancient stone measures endurance before granting passage.`;
  } else if (spriteKey === 'flame_drake') {
    enemySubline = `Sweeping embers over the ${regionName} ridge`;
    enemyLine =
      enemySlot === 3
        ? `Wingbeats kindle the ${regionName} crest! Bring ${enemy.requiredCells} Energy Cells or scorch in the ash.`
        : enemySlot === 2
        ? `My embers guard that cache! Show ${enemy.requiredCells} Cells of nerve or flee beneath my wings.`
        : `Fire-spined wings claim the ${place}. Stand steady with ${enemy.requiredCells} Energy Cells, traveler!`;
  } else if (spriteKey === 'hooded_wraith') {
    enemySubline = `Drifting through the ${regionName} mist`;
    enemyLine =
      enemySlot === 3
        ? `Lantern light fades at the ${regionName} threshold... offer ${enemy.requiredCells} Energy Cells to pass.`
        : enemySlot === 2
        ? `Cold silence binds that chest. Only ${enemy.requiredCells} Cells of will can break my vigil.`
        : `Hollow winds carry your footsteps through the ${place}. Turn back or match my chill.`;
  } else if (spriteKey === 'spider') {
    enemySubline = `Spinning rune-webs across ${regionName}`;
    enemyLine =
      enemySlot === 3
        ? `Every thread on the ${regionName} crest trembles—bring ${enemy.requiredCells} Energy Cells or tangle fast!`
        : enemySlot === 2
        ? `Silk binds that prize tight! Pay ${enemy.requiredCells} Cells of spark before my fangs snap.`
        : `Chittering legs patrol the ${place}. Step into my web only if you hold ${enemy.requiredCells} Cells!`;
  } else if (spriteKey === 'crystal_scorpion') {
    enemySubline = `Skittering between ${regionName} shards`;
    enemyLine =
      enemySlot === 3
        ? `Faceted claws guard the ${regionName} edge! Prove ${enemy.requiredCells} Energy Cells or taste my sting.`
        : enemySlot === 2
        ? `Prism shards claimed that chest! Show ${enemy.requiredCells} Cells of grit or scatter from the shore.`
        : `Crystal armor rings along the ${place}. Only ${enemy.requiredCells} Energy Cells will turn my tail!`;
  } else if (spriteKey === 'vine_plant') {
    enemySubline = `Coiling thorny tendrils along ${regionName}`;
    enemyLine =
      enemySlot === 3
        ? `Thorns choke the ${regionName} summit! Bring ${enemy.requiredCells} Energy Cells or feed the roots.`
        : enemySlot === 2
        ? `My tendrils wrapped that chest first! Muster ${enemy.requiredCells} Cells before the vines close.`
        : `Hungry blooms wake beside the ${place}. Keep ${enemy.requiredCells} Energy Cells ready, walker!`;
  } else if (spriteKey === 'fiery_boar') {
    enemySubline = `Snorting sparks down the ${regionName} track`;
    enemyLine =
      enemySlot === 3
        ? `Hooves tear up the ${regionName} crest! Hold ${enemy.requiredCells} Energy Cells or get bowled aside!`
        : enemySlot === 2
        ? `Nobody touches that chest on my turf! Bring ${enemy.requiredCells} Cells or outrun a charging mane!`
        : `Cinders fly wherever I charge in the ${place}. Brace with ${enemy.requiredCells} Energy Cells!`;
  } else if (spriteKey === 'rune_beast') {
    enemySubline = `Prowling beneath ${regionName} runes`;
    enemyLine =
      enemySlot === 3
        ? `Crimson sigils flare across ${regionName}! Answer the hunt with ${enemy.requiredCells} Energy Cells.`
        : enemySlot === 2
        ? `Runes seal that chest to my teeth. Show ${enemy.requiredCells} Cells of strength or yield the path.`
        : `Ancient markings burn along my back in the ${place}. Stand firm with ${enemy.requiredCells} Cells!`;
  } else if (spriteKey === 'swamp_horror') {
    enemySubline = `Lumbering out of the ${regionName} mire`;
    enemyLine =
      enemySlot === 3
        ? `Moss and timber bar the ${regionName} crest! Prove ${enemy.requiredCells} Energy Cells to break through.`
        : enemySlot === 2
        ? `Rootbound arms claim that cache. Only ${enemy.requiredCells} Cells of spark can pry it free.`
        : `Heavy bark groans across the ${place}. Mud and root swallow careless travelers.`;
  } else if (spriteKey === 'lavender_stag') {
    enemySubline = `Gliding with spirit-antlers in ${regionName}`;
    enemyLine =
      enemySlot === 3
        ? `Twilight antlers crown the ${regionName} crest. Carry ${enemy.requiredCells} Energy Cells to earn passage.`
        : enemySlot === 2
        ? `Only a worthy traveler claims that relic. Show ${enemy.requiredCells} Cells of spirit.`
        : `Violet mist answers my stride in the ${place}. Walk with respect—or prove ${enemy.requiredCells} Cells.`;
  } else if (spriteKey === 'serpent_dragon') {
    enemySubline = `Coiling across the ${regionName} pass`;
    enemyLine =
      enemySlot === 3
        ? `Scales lock down the ${regionName} summit! Bring ${enemy.requiredCells} Energy Cells to face the wyrm.`
        : enemySlot === 2
        ? `My coils guard that hoard! Pay ${enemy.requiredCells} Cells of courage or slink back down.`
        : `A long shadow uncoils across the ${place}. Meet my gaze with ${enemy.requiredCells} Energy Cells!`;
  } else {
    enemySubline = `Crackling spores along the ${regionName} trail`;
    enemyLine =
      enemySlot === 3
        ? `Heh! The summit blooms thick with spores—bring ${enemy.requiredCells} Energy Cells if you dare push past!`
        : enemySlot === 2
        ? `Spores claimed that treasure first! Pay ${enemy.requiredCells} Cells of spark or hop back down the trail!`
        : `Step lightly in ${regionName}, walker—our roots tangled the ${place} long before your lantern!`;
  }

  return {
    playerSpeaker: CHARACTER_NAMES[characterId],
    playerLine,
    playerSubline,
    enemySpeaker: enemy.name,
    enemyLine,
    enemySubline,
    enemyVoiceKey: spriteKey,
    repeatSummary: `${enemy.name} still holds the ${regionName} trail (${enemy.requiredCells} Energy Cells required).`,
    playerReadMs: 3300,
    enemyReadMs: 3500,
  };
}

export function getInitialEncounterPhase(isRepeatEncounter: boolean): EncounterFlowPhase {
  return isRepeatEncounter ? 'decision' : 'approaching';
}

export function advanceEncounterPhase(phase: EncounterFlowPhase): EncounterFlowPhase {
  if (phase === 'approaching') return 'player_speaks';
  if (phase === 'player_speaks') return 'enemy_speaks';
  if (phase === 'enemy_speaks') return 'decision';
  return phase;
}

export function skipEncounterDialogue(_phase: EncounterFlowPhase): EncounterFlowPhase {
  return 'decision';
}

export function getEncounterDialogue(params: {
  locationIndex: 0 | 1 | 2 | 3;
  enemy: EnemyDef;
  enemySlot: 1 | 2 | 3;
  ambush?: boolean;
}): EncounterDialogueBeat | null {
  const { locationIndex, enemy, enemySlot, ambush = false } = params;
  // Ambushes skip optional banter and engage immediately
  if (ambush) return null;

  const spriteKey = resolveEnemySpriteKey(enemy.visualType);
  const place = REGION_TAG[locationIndex];

  if (spriteKey === 'owl') {
    return {
      speaker: enemy.name,
      line:
        enemySlot === 3
          ? `"None pass the ${place} shrine without proving their stride!"`
          : `"Keen eyes miss no traveler beneath the ${place}."`,
      subline: 'Aloft above the trail, watching your lantern.',
    };
  }

  if (spriteKey === 'wolf') {
    return {
      speaker: enemy.name,
      line:
        enemySlot === 2
          ? `"That sealed relic chest belongs to the ${place} pack—stand or flee!"`
          : `"Your footsteps carry ember scent across the ${place}..."`,
      subline: 'Crouched low along the trail edge.',
    };
  }

  if (spriteKey === 'guardian') {
    return {
      speaker: enemy.name,
      line:
        enemySlot === 3
          ? `"The Waystone Lantern remains sealed until your Energy answers mine."`
          : `"Ancient stone remembers every oath spoken on the ${place}."`,
      subline: 'Blocking the road with steady resolve.',
    };
  }

  return {
    speaker: enemy.name,
    line:
      enemySlot === 2
        ? `"Spores guard the sunken cache! Show ${enemy.requiredCells} Cells or turn back!"`
        : `"Step lightly here, Walker—the ${place} belongs to the wild!"`,
    subline: 'Spores crackle as it hops onto the path.',
  };
}
