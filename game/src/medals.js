// The 66 medals: 11 deeds x 6 ranks. Each medal is a real test against the
// lifetime stats in the save; the Arsenal shows progress toward the next rank.
// Row: [stat key, deed name, unit, [6 thresholds]]
const DEEDS = [
  ['wins', 'Banner Victor', 'battles won', [1, 5, 12, 24, 40, 75]],
  ['kills', 'Foe Reaper', 'foes defeated', [10, 50, 150, 350, 700, 1500]],
  ['bosses', 'Boss Slayer', 'bosses defeated', [1, 3, 6, 9, 12, 24]],
  ['crits', 'Critical Eye', 'critical hits', [5, 25, 75, 200, 450, 1000]],
  ['heals', 'Merciful Hand', 'HP healed', [50, 250, 750, 2000, 5000, 12000]],
  ['mapsCleared', 'Realm Walker', 'campaign maps cleared', [1, 4, 8, 12, 18, 24]],
  ['flawless', 'Unbroken Banner', 'flawless victories', [1, 3, 6, 10, 16, 25]],
  ['abilitiesUsed', 'Skill Master', 'skills used', [10, 60, 180, 450, 1000, 2500]],
  ['itemsUsed', 'Quartermaster', 'items used', [3, 15, 40, 100, 220, 500]],
  ['damageDealt', 'Starforge Hammer', 'damage dealt', [500, 2500, 8000, 20000, 50000, 120000]],
  ['endlessWaves', 'Ascension Climber', 'endless waves cleared', [1, 3, 6, 10, 15, 25]],
];
const RANKS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Starforged'];
const RANK_COLORS = ['#c98a4b', '#c9ced6', '#ffd166', '#a8e6e0', '#8be9fd', '#ff9ff3'];

export const MEDALS = [];
DEEDS.forEach(([stat, deed, unit, thresholds]) => {
  thresholds.forEach((threshold, rank) => {
    MEDALS.push({
      id: `medal-${stat}-${rank}`, stat, deed, unit, threshold, rank,
      name: `${deed} ${['I', 'II', 'III', 'IV', 'V', 'VI'][rank]}`,
      rankName: RANKS[rank], color: RANK_COLORS[rank],
      desc: `${unit[0].toUpperCase()}${unit.slice(1)}: ${threshold}`,
      test: (stats) => (stats[stat] || 0) >= threshold,
    });
  });
});
export const earnedMedals = (stats) => MEDALS.filter((m) => m.test(stats));
export const EMPTY_STATS = Object.fromEntries(DEEDS.map(([stat]) => [stat, 0]));
