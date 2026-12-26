/* Little Valley Builders — 20 cumulative stories */
(function () {
  const RAW = [
    { id: 1,  word: 'Bulldozer',    key: 'bulldozer',   title: 'Clear the Path',      verb: 'PUSH!',   sfx: 'dig',     choices: ['bulldozer', 'tree', 'bridge'] },
    { id: 2,  word: 'Excavator',    key: 'excavator',   title: 'Dig the Hole',        verb: 'DIG!',    sfx: 'scoop',   choices: ['excavator', 'dumptruck', 'hammer'] },
    { id: 3,  word: 'Dump truck',   key: 'dumptruck',   title: 'Haul the Rocks',      verb: 'DUMP!',   sfx: 'dump',    choices: ['dumptruck', 'tractor', 'ladder'] },
    { id: 4,  word: 'Crane',        key: 'crane',       title: 'Lift the Beam',       verb: 'LIFT!',   sfx: 'lift',    choices: ['crane', 'excavator', 'paint'] },
    { id: 5,  word: 'Mixer',        key: 'mixer',       title: 'Pour the Concrete',   verb: 'POUR!',   sfx: 'pour',    choices: ['mixer', 'dumptruck', 'wateringcan'] },
    { id: 6,  word: 'Hammer',       key: 'hammer',      title: 'Build the Frame',     verb: 'BANG!',   sfx: 'hammer',  choices: ['hammer', 'saw', 'seed'] },
    { id: 7,  word: 'Saw',          key: 'saw',         title: 'Cut the Planks',      verb: 'SAW!',    sfx: 'saw',     choices: ['saw', 'ladder', 'paint'] },
    { id: 8,  word: 'Ladder',       key: 'ladder',      title: 'Reach Up High',       verb: 'CLIMB!',  sfx: 'pop',     choices: ['ladder', 'fence', 'crane'] },
    { id: 9,  word: 'Roof',         key: 'roof',        title: 'Put On the Roof',     verb: 'ROOF!',   sfx: 'hammer',  choices: ['roof', 'bridge', 'tree'] },
    { id: 10, word: 'Paint',        key: 'paint',       title: 'Paint the Cottage',   verb: 'PAINT!',  sfx: 'pop',     choices: ['paint', 'seed', 'mixer'] },
    { id: 11, word: 'Bridge',       key: 'bridge',      title: 'Cross the River',     verb: 'BUILD!',  sfx: 'hammer',  choices: ['bridge', 'dam', 'fence'] },
    { id: 12, word: 'Dam',          key: 'dam',         title: 'Make a Little Dam',   verb: 'BUILD!',  sfx: 'dump',    choices: ['dam', 'bridge', 'windmill'] },
    { id: 13, word: 'River',        key: 'river',       title: 'Let the Water Flow',  verb: 'FLOW!',   sfx: 'splash',  choices: ['river', 'seed', 'roof'] },
    { id: 14, word: 'Tractor',      key: 'tractor',     title: 'Plow the Field',      verb: 'PLOW!',   sfx: 'engine',  choices: ['tractor', 'bulldozer', 'wateringcan'] },
    { id: 15, word: 'Seeds',        key: 'seed',        title: 'Sow the Seeds',       verb: 'SOW!',    sfx: 'plant',   choices: ['seed', 'paint', 'hammer'] },
    { id: 16, word: 'Watering can', key: 'wateringcan', title: 'Water the Garden',    verb: 'WATER!',  sfx: 'splash',  choices: ['wateringcan', 'mixer', 'saw'] },
    { id: 17, word: 'Tree',         key: 'tree',        title: 'Plant Apple Trees',   verb: 'PLANT!',  sfx: 'plant',   choices: ['tree', 'fence', 'ladder'] },
    { id: 18, word: 'Fence',        key: 'fence',       title: 'Build a Fence',       verb: 'BUILD!',  sfx: 'hammer',  choices: ['fence', 'tree', 'dam'] },
    { id: 19, word: 'Windmill',     key: 'windmill',    title: 'Wind on the Hill',    verb: 'SPIN!',   sfx: 'lift',    choices: ['windmill', 'crane', 'roof'] },
    { id: 20, word: 'Valley',       key: 'valley',      title: 'Our Rebuilt Valley',  verb: 'HOORAY!', sfx: 'celebrate', choices: ['valley', 'bulldozer', 'tractor'] }
  ];

  // Deterministic per-story shuffle so choices vary but never repeat the same layout
  RAW.forEach(function (s, i) {
    const arr = s.choices.slice();
    let seed = (i + 1) * 2654435761 >>> 0;
    for (let j = arr.length - 1; j > 0; j--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const k = seed % (j + 1);
      const tmp = arr[j]; arr[j] = arr[k]; arr[k] = tmp;
    }
    s.choices = arr;
    s.wordKey = 'word_' + s.key;
  });

  window.VALLEY_STORIES = RAW;
})();
