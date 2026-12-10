// Tuning and vocabulary for When the Mountain Calls.
// The whole pass is one 48x27 ASCII field cut into nine regions (3x3).
// Every number a player needs for a decision lives here so the panel,
// the encounter card and the rules can never disagree with each other.

export const MAP = { width: 48, height: 27, regionW: 16, regionH: 9 };
export const VIEW = { width: 1280, height: 720 };
export const CARRY_LIMIT = 3;
export const PLAYER = { maxHp: 26, strikeMin: 3, strikeMax: 5, startRations: 3 };

// Region names run low to high: R1 is the trailhead, R9 the summit.
// The seed shuffles the middle names, never the two ends, so the clue
// ("the relic waits in R9") is always true and always readable.
export const REGION_ENDS = { first: 'Trailhead Hollow', last: 'Summit Shrine' };
export const REGION_MIDDLE = [
  'Pine Stair', 'Scree Shelf', 'Meltwater Ford', 'Lantern Dark',
  'Goat Ledge', 'Old Cairn Field', 'Glacier Tongue',
];

// One quest per seed. `verb` is what the panel orders, `object` what
// waits in R9, `counter` the gear that answers it cleanly.
export const QUESTS = [
  {
    id: 'relic', title: 'RECOVER THE RELIC', object: 'the Sun Relic',
    mark: '*', counter: 'ward',
    clue: 'True clue: cairns lean NE all the way. The relic glints in R9; scree bites bare hands.',
    done: 'Relic in your pack. The mountain notices. Get back to R1 alive.',
  },
  {
    id: 'curse', title: 'BREAK THE CURSE', object: 'the cursed bell',
    mark: '!', counter: 'ward',
    clue: 'True clue: no birds sing past R6. The cursed bell hangs in R9; a ward muffles it.',
    done: 'The bell cracks silent. Snow starts falling uphill. Return to R1.',
  },
  {
    id: 'beast', title: 'DRIVE OUT THE BEAST', object: 'the pass-beast',
    mark: 'B', counter: 'salt',
    clue: 'True clue: three-toed tracks climb NE. The beast dens in R9; salt turns its nose.',
    done: 'The beast flees over the ridge. Its pack will hunt the way back. Reach R1.',
  },
];

// Gear is the decision engine: three slots, six tools, each tool the
// clean answer to one kind of danger and a charge spent in a fight.
export const GEAR = {
  rope:   { name: 'Rope',    glyph: 'r', charges: 3, use: 'fords, scree, snaring foes' },
  lantern:{ name: 'Lantern', glyph: 'L', charges: 4, use: 'the dark, flaring wraiths' },
  salt:   { name: 'Salt',    glyph: 's', charges: 3, use: 'wolves and the beast' },
  ward:   { name: 'Ward',    glyph: 'w', charges: 3, use: 'curses and wraiths' },
  pitons: { name: 'Pitons',  glyph: 'p', charges: 3, use: 'scree and glacier ice' },
  herb:   { name: 'Herb',    glyph: 'h', charges: 2, use: 'heal 6, or bait a beast' },
};
export const GEAR_ORDER = ['rope', 'lantern', 'salt', 'ward', 'pitons', 'herb'];

// Ordinary foes. `fears` names the gear that ends the fight cleanly;
// `bite` is the HP a plain strike trade costs you, shown before you pick.
export const FOES = {
  wolf:   { name: 'ridge wolf', glyph: 'w', hp: 7,  bite: 2, fears: 'salt',    bait: 'salt on the wind' },
  bandit: { name: 'toll bandit', glyph: 'b', hp: 9, bite: 3, fears: 'rope',    bait: 'a ration, tossed wide' },
  wraith: { name: 'bell wraith', glyph: 'W', hp: 8, bite: 3, fears: 'lantern', bait: 'a ration, left cold' },
  goat:   { name: 'mad goat', glyph: 'g', hp: 6,   bite: 2, fears: 'herb',    bait: 'herb leaves' },
};

export const WEATHER = ['CLEAR', 'WIND RISING', 'SNOW', 'SNOWSTORM'];
export const CREDITS = 'Original ASCII art & code by the entrant (satsuki-sys). No asset packs used.';
