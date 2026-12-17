export interface RR41TmEntry {
  move: string;
  /** Estágio mínimo de progressão (0 = Pré-Brock ... 6 = Pré-Blaine/E4). */
  stage: number;
  /** Localização resumida onde o TM fica disponível no Radical Red 4.1. */
  location: string;
}

/**
 * Tabela de progressão de TMs do Pokémon Radical Red 4.1 por estágio (Level Cap / Split).
 * Permite recomendar apenas TMs que o jogador já consegue obter no ponto atual da run.
 */
export const RR41_TM_PROGRESSION: readonly RR41TmEntry[] = [
  // Stage 0 — Pré-Brock (Cap <= 15)
  { move: 'Bullet Seed', stage: 0, location: 'Viridian Forest' },
  { move: 'Protect', stage: 0, location: 'Pewter / Early' },
  { move: 'Work Up', stage: 0, location: 'Route 2 / Early' },
  { move: 'Roost', stage: 0, location: 'Route 2 / Early' },
  { move: 'Pluck', stage: 0, location: 'Pewter City' },
  { move: 'Trailblaze', stage: 0, location: 'Viridian Forest' },
  { move: 'Chilling Water', stage: 0, location: 'Early Game' },
  { move: 'Pounce', stage: 0, location: 'Viridian Forest' },
  { move: 'Struggle Bug', stage: 0, location: 'Viridian Forest' },
  { move: 'Thief', stage: 0, location: 'Mt. Moon / Early' },
  { move: 'Rock Tomb', stage: 0, location: 'Pewter Gym (Brock)' },

  // Stage 1 — Pré-Misty (Cap <= 27)
  { move: 'Water Pulse', stage: 1, location: 'Cerulean / Mt. Moon' },
  { move: 'Shock Wave', stage: 1, location: 'Route 24 / Cerulean' },
  { move: 'Dig', stage: 1, location: 'Cerulean City' },
  { move: 'Brick Break', stage: 1, location: 'S.S. Anne / Cerulean' },
  { move: 'Aerial Ace', stage: 1, location: 'Route 25 / Cerulean' },
  { move: 'Icy Wind', stage: 1, location: 'Cerulean / Route 24' },
  { move: 'Low Sweep', stage: 1, location: 'Mt. Moon / Cerulean' },
  { move: 'Bulldoze', stage: 1, location: 'Mt. Moon' },
  { move: 'Taunt', stage: 1, location: 'Cerulean / Route 5' },
  { move: 'Reflect', stage: 1, location: 'Cerulean / Dept. Store' },
  { move: 'Light Screen', stage: 1, location: 'Cerulean / Dept. Store' },
  { move: 'Stealth Rock', stage: 1, location: 'Mt. Moon' },
  { move: 'Draining Kiss', stage: 1, location: 'Mt. Moon' },
  { move: 'Snarl', stage: 1, location: 'Route 25' },
  { move: 'Charge Beam', stage: 1, location: 'Cerulean' },
  { move: 'Flip Turn', stage: 1, location: 'Cerulean Gym (Misty)' },
  { move: 'U-turn', stage: 1, location: 'Route 25 / Mid' },
  { move: 'Volt Switch', stage: 1, location: 'Vermilion / Surge' },

  // Stage 2 — Pré-Surge (Cap <= 34)
  { move: 'Thunder Wave', stage: 2, location: 'Vermilion / S.S. Anne' },
  { move: 'Facade', stage: 2, location: 'Vermilion / Route 11' },
  { move: 'Body Slam', stage: 2, location: 'S.S. Anne / Tutor' },
  { move: 'Will-O-Wisp', stage: 2, location: 'Vermilion / Lavender' },
  { move: 'Toxic', stage: 2, location: 'Vermilion / Route 11' },
  { move: 'Scald', stage: 2, location: 'Cerulean / Vermilion' },
  { move: 'Shadow Claw', stage: 2, location: 'Vermilion / Route 11' },
  { move: 'Acrobatics', stage: 2, location: 'Route 11 / Vermilion' },
  { move: 'Electroweb', stage: 2, location: 'Vermilion City' },
  { move: 'Venoshock', stage: 2, location: 'Route 11' },
  { move: 'Smart Strike', stage: 2, location: 'S.S. Anne' },
  { move: 'Smack Down', stage: 2, location: "Diglett's Cave" },
  { move: 'Rock Slide', stage: 2, location: 'Rock Tunnel / Diglett' },

  // Stage 3 — Pré-Erika (Cap <= 44, Celadon Dept. Store & Game Corner)
  { move: 'Flamethrower', stage: 3, location: 'Celadon Game Corner' },
  { move: 'Ice Beam', stage: 3, location: 'Celadon Game Corner' },
  { move: 'Thunderbolt', stage: 3, location: 'Celadon Game Corner' },
  { move: 'Energy Ball', stage: 3, location: 'Celadon / Erika' },
  { move: 'Giga Drain', stage: 3, location: 'Celadon Gym (Erika)' },
  { move: 'Psychic', stage: 3, location: 'Saffron / Celadon' },
  { move: 'Shadow Ball', stage: 3, location: 'Celadon Game Corner' },
  { move: 'Dark Pulse', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Flash Cannon', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Dazzling Gleam', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Sludge Bomb', stage: 3, location: 'Celadon / Rocket Hideout' },
  { move: 'Earth Power', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Aura Sphere', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Air Slash', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Dragon Pulse', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Psyshock', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Mystical Fire', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Hyper Voice', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Surf', stage: 3, location: 'Celadon / Fuchsia' },
  { move: 'Fire Punch', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Ice Punch', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Thunder Punch', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Drain Punch', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Iron Head', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Zen Headbutt', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Seed Bomb', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Liquidation', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Play Rough', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Leech Life', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'X-Scissor', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Poison Jab', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Crunch', stage: 3, location: 'Celadon / Tutor' },
  { move: 'Rock Blast', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Icicle Spear', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Pin Missile', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Body Press', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Hex', stage: 3, location: 'Pokémon Tower' },
  { move: 'Power-Up Punch', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Swords Dance', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Calm Mind', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Bulk Up', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Substitute', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Defog', stage: 3, location: 'Celadon / Route 16' },
  { move: 'Roar', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Overheat', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Leaf Storm', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Focus Blast', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Fire Blast', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Blizzard', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Thunder', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Hydro Pump', stage: 3, location: 'Celadon Dept. Store' },
  { move: 'Hurricane', stage: 3, location: 'Celadon Dept. Store' },

  // Stage 4 — Pré-Giovanni / Silph Co. (Cap <= 56)
  { move: 'Earthquake', stage: 4, location: 'Saffron / Silph Co.' },
  { move: 'Close Combat', stage: 4, location: 'Saffron / Dojo' },
  { move: 'Stone Edge', stage: 4, location: 'Silph Co. / Saffron' },
  { move: 'Wild Charge', stage: 4, location: 'Saffron / Power Plant' },
  { move: 'Flare Blitz', stage: 4, location: 'Saffron / Tutor' },
  { move: 'Brave Bird', stage: 4, location: 'Saffron / Tutor' },
  { move: 'High Horsepower', stage: 4, location: 'Saffron / Silph Co.' },
  { move: 'Stomping Tantrum', stage: 4, location: 'Saffron / Silph Co.' },
  { move: 'Dual Wingbeat', stage: 4, location: 'Saffron / Tutor' },
  { move: 'Triple Axel', stage: 4, location: 'Saffron / Tutor' },
  { move: 'Knock Off', stage: 4, location: 'Saffron / Tutor' },
  { move: 'Ice Spinner', stage: 4, location: 'Saffron / Silph Co.' },
  { move: 'Psychic Fangs', stage: 4, location: 'Saffron / Silph Co.' },
  { move: 'Gunk Shot', stage: 4, location: 'Saffron / Tutor' },
  { move: 'Outrage', stage: 4, location: 'Saffron / Tutor' },
  { move: 'Dragon Claw', stage: 4, location: 'Saffron / Silph Co.' },
  { move: 'Superpower', stage: 4, location: 'Saffron / Tutor' },
  { move: 'Nasty Plot', stage: 4, location: 'Saffron / Silph Co.' },
  { move: 'Dragon Dance', stage: 4, location: 'Saffron / Silph Co.' },
  { move: 'Trick Room', stage: 4, location: 'Saffron Gym (Sabrina)' },
  { move: 'Tailwind', stage: 4, location: 'Saffron / Tutor' },
  { move: 'Spikes', stage: 4, location: 'Saffron / Silph Co.' },
  { move: 'Toxic Spikes', stage: 4, location: 'Saffron / Fuchsia' },
  { move: 'Draco Meteor', stage: 4, location: 'Saffron / Tutor' },

  // Stage 5 — Pré-Sabrina / Pré-Koga (Cap <= 68)
  { move: 'Sludge Wave', stage: 5, location: 'Fuchsia / Koga' },
  { move: 'Heat Wave', stage: 5, location: 'Fuchsia / Tutor' },
  { move: 'Poltergeist', stage: 5, location: 'Fuchsia / Tutor' },
  { move: 'Scale Shot', stage: 5, location: 'Fuchsia / Safari Zone' },
  { move: 'Scorching Sands', stage: 5, location: 'Fuchsia / Tutor' },
  { move: 'Grassy Glide', stage: 5, location: 'Fuchsia / Tutor' },
  { move: 'Expanding Force', stage: 5, location: 'Saffron / Tutor' },
  { move: 'Rising Voltage', stage: 5, location: 'Power Plant / Tutor' },
  { move: 'Encore', stage: 5, location: 'Fuchsia / Tutor' },

  // Stage 6 — Pré-Blaine / Clair / E4 (Cap > 68)
  { move: 'Meteor Beam', stage: 6, location: 'Cinnabar / Victory Road' },
  { move: 'Explosion', stage: 6, location: 'Victory Road' },
  { move: 'Solar Beam', stage: 6, location: 'Cinnabar Mansion' },
  { move: 'Solar Blade', stage: 6, location: 'Cinnabar / Seafoam' },
  { move: 'Pollen Puff', stage: 6, location: 'Victory Road' },
];

export const RR41_TM_BY_NAME: ReadonlyMap<string, RR41TmEntry> = new Map(
  RR41_TM_PROGRESSION.map((entry) => [entry.move.toLowerCase(), entry]),
);

/**
 * Converte o Level Cap atual do Boss selecionado em um estágio de progressão (0..6)
 * do Radical Red 4.1 para filtrar quais TMs já estão disponíveis.
 */
export function resolveProgressionStage(levelCap: number): number {
  if (levelCap <= 15) return 0; // Pré-Brock
  if (levelCap <= 27) return 1; // Pré-Misty
  if (levelCap <= 34) return 2; // Pré-Surge
  if (levelCap <= 44) return 3; // Pré-Erika / Celadon
  if (levelCap <= 56) return 4; // Pré-Giovanni / Silph Co.
  if (levelCap <= 68) return 5; // Pré-Sabrina / Koga
  return 6; // Pré-Blaine / Clair / E4
}
