# Inventory

Everything placed in the city, found by going through every `scene.add` in `src/main.js`,
`src/explosions.js` and `src/rockets.js`, each kind with its id in the catalog (`src/catalog.js`)
and in the museum (`src/museum.js`; L landmarks, S scenes, A animals, V what one drives or flies, T
traffic, P people moving; a number after a dash is one of a kind's variants or groups). The museum shows every kind with an id,
built by the same code as in the city; it leaves out the ground and city, the effects and what
belongs to its building or place (no id below). Anything new placed in the city gets an id and a
place in the museum too.

## Ground and city

| What                                                                         | Where                | File                                      |
| ---------------------------------------------------------------------------- | -------------------- | ----------------------------------------- |
| Terrain, water on the Rhine, map or aerial photo as ground                   | whole area           | `terrain.js`, `ground.js`, `groundmap.js` |
| Buildings with drawn facades, blown up and rebuilt                           | whole area           | `buildings.js`, `facade.js`               |
| Bridges, the Käppelijoch on the Mittlere Brücke                              | Rhine                | `main.js`                                 |
| The passage under the Mittlere Brücke's Kleinbasel end                       | Unterer Rheinweg     | `passage.js`                              |
| Rails on the ground and the decks                                            | tram and train lines | `rails.js`                                |
| Trees (single and from the photo's crowns), none at UNTREED and by fountains | whole area           | `trees.js`, `main.js`                     |
| Sky, sun, day and night                                                      |                      | `sky.js`, `daylight.js`                   |
| Names of quarters, towns and landmarks                                       | whole area           | `main.js`                                 |
| Street map (menu): on the terrain, the roofs as the buildings                | whole area           | `streetmap.js`, `main.js`                 |

## Landmarks and decorations

| Id  | What                                      | Where                 | File                                          |
| --- | ----------------------------------------- | --------------------- | --------------------------------------------- |
| L1  | 30 Basiliskbrunnen                        | all over the city     | `fountains.js`, `catalog.js`, `sites-data.js` |
| L2  | Tetrahedron in the three countries' flags | Dreiländereck         | `tripoint.js`, `catalog.js`                   |
| L3  | Tower cranes, with a peak or flat         | building sites        | `crane.js`, `catalog.js`                      |
|     | St. Jakob-Park in FC Basel's colors       | St. Jakob             | `main.js`                                     |
|     | Roche's buildings, a green roof gray      | Roche site            | `main.js`                                     |
|     | Basel SBB: platform roofs, front, clocks  | Basel SBB             | `main.js`, `station.js`, `clocks.js`          |
|     | Badischer Bahnhof's platform roofs        | Badischer Bahnhof     | `main.js`                                     |
|     | Fire station: gray, gates, name           | WGS84 47.5562, 7.5824 | `firestation.js`                              |
|     | Rainbow flags on the Münster's towers     | Münster               | `pride.js`                                    |
|     | Elisabethenkirche in rainbow stripes      | Elisabethenkirche     | `main.js`, `pride.js`                         |
|     | Red obstruction lights by night           | high buildings        | `beacons.js`, `obstacles-data.js`             |
|     | St. Jakob-Park's pitch lit by night       | St. Jakob             | `floodlight.js`, `main.js`                    |
|     | Golden lights by night, flags by day      | Mittlere Brücke       | `bridgelights.js`, `main.js`                  |
|     | A building with old-town windows          |                       | `main.js`, `facade.js`                        |
|     | Novartis Pavillon's light show and ticker | Novartis Campus       | `pavilion.js`, `main.js`                      |
|     | "PUMA" mown into a lawn                   | Erlenmatt             | `lawn.js`                                     |
|     | Graffiti (FCB pieces and tags)            | GRAFFITI list         | `graffiti.js`                                 |
|     | Whole cars and whole trams                | City and museum       | `graffiti.js`, `movers.js`                    |

## Animals

| Id  | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Where                           | File                                  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------- |
| A1  | Elephants, rhinos, giraffes, hippos, zebras, seals, flamingos, boars, donkeys, goats, penguins, ducks, lions, bison, reindeer, sable antelopes, wild asses, pelicans, okapis, llamas, kangaroos, peacocks, lesser kudus, ponies, zebus, cheetahs, ostriches, mouflons, peacock goats, heath sheep, storks, gorillas, wild dogs, pygmy hippos, snow leopards, king penguins, chimpanzees, ruffed lemurs, orang-utans, macaques, bald ibises, woolly monkeys, otters, minipigs, nutrias, squirrel monkeys, ground hornbills, ring-tailed lemurs, muntjacs, chickens, keas, porcupines, ursons, meerkats | Zoo Basel                       | `zoo.js`, `zookinds.js`, `catalog.js` |
| A1  | A crocodile                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Merian Gärten                   | `zoo.js`, `catalog.js`                |
| A1  | Deer, boars, donkeys, chamois, goats, foxes, monkeys, swans, ducks, geese, wildcat, lynx, howling wolf, wolf, wisents, ponies, striped goats, woolly pigs, jays, pheasants, chickens, rabbits, guinea pigs, frogs, lizards, eagle owl                                                                                                                                                                                                                                                                                                                                                                 | Lange Erlen                     | `zoo.js`, `zookinds.js`, `catalog.js` |
| A1  | Albino roe deer, roaming freely                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | woods of the Lange Erlen        | `zoo.js`, `catalog.js`                |
| A1  | Gray herons, a great egret, cormorants (one drying its wings)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | not in the city yet             | `zoo.js`, `catalog.js`                |
| S1  | A swan family, fed by the old man                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Rhine bank, St. Johann          | `zoo.js` (createSwans)                |
| A4  | 12 flocks of birds                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | bridges, parks, squares         | `birds.js`, `catalog.js`              |
| A2  | Whale families among the ships                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Rhine                           | `ships.js`                            |
| A3  | The sea serpent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Rhine before the Roche towers   | `serpent.js`, `catalog.js`            |
| A5  | The basilisk, flown as a plane                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Wettsteinbrücke, Grossbasel end | `basilisk.js`, `catalog.js`           |
| P2  | Swan families beside the Rhine swimmers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Rheinweg round                  | `swimmers.js`                         |

## People in scenes

| Id  | What                                                                       | Where                        | File                        |
| --- | -------------------------------------------------------------------------- | ---------------------------- | --------------------------- |
| S1  | The old man in a cap feeding the swans                                     | Rhine bank, St. Johann       | `catalog.js`                |
| S2  | Women sunbathing on towels, a yoga row and dancing friends, some on towels | around LV95 2610515, 1268548 | `catalog.js`                |
| S3  | Black men, each in other clothes                                           | Kleinbasel                   | `catalog.js` (MEN)          |
| S4  | Sex workers in a lane                                                      | Kleinbasel                   | `catalog.js` (WOMEN)        |
| S5  | Four friends dancing on each Roche tower                                   | Roche towers                 | `catalog.js`                |
| S6  | A girl on her pink bike, her sister on a tricycle                          | Erlenmatt                    | `bike.js`, `catalog.js`     |
| S7  | Football training: teams, goalkeepers, coaches, a throwing drill           | St. Jakob-Park's pitch       | `football.js`, `catalog.js` |
| S8  | A Fasnacht clique: drum major, pipers, drummers                            | Marktplatz                   | `fasnacht.js`, `catalog.js` |

## People moving around

| Id  | What                                                                                                                                           | Where                              | File          |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------- |
| P1  | Pedestrians in parties: alone, two, three, with a child (beside or on the shoulders), pram, buggy, dog, wheelchair (alone or pushed), crutches | inner city, Zoo Basel, Lange Erlen | `walkers.js`  |
| P2  | Rhine swimmers and joggers with dry bags                                                                                                       | Rheinweg round                     | `swimmers.js` |
| P3  | Cyclists and e-scooter riders                                                                                                                  | Kleinbasel bank                    | `runners.js`  |

## Vehicles one drives or flies

| Id  | What                               | Where                           | File                          |
| --- | ---------------------------------- | ------------------------------- | ----------------------------- |
| V1  | Police vans (one unmarked)         | St. Johann, Klybeck, Claraplatz | `police.js`, `catalog.js`     |
| V2  | Ambulance                          | WGS84 47.5613, 7.5854           | `ambulance.js`, `catalog.js`  |
| V3  | Turntable ladder fire truck        | fire station                    | `firetruck.js`, `catalog.js`  |
| V4  | Motorcycles (one poison green)     | Claraplatz                      | `motorcycle.js`, `catalog.js` |
| V5  | A quad                             | Claraplatz                      | `quad.js`, `catalog.js`       |
| V6  | Traxxas XRT                        | St. Johanns-Park                | `xrt.js`, `catalog.js`        |
| V7  | Tank                               | Kaserne                         | `tank.js`, `catalog.js`       |
| V8  | Drone                              | over the Münster's roof         | `drone.js`, `catalog.js`      |
| V9  | Dinosaur                           | Merian Gärten                   | `dino.js`, `catalog.js`       |
| V10 | Rega H145 and AW109 on helipads    | Universitätsspital roof         | `rega.js`, `catalog.js`       |
| V11 | Fighter jet                        | BIZ tower roof                  | `jet.js`, `catalog.js`        |
| V12 | UFO                                | Novartis Campus                 | `ufo.js`, `catalog.js`        |
| V13 | Two airliners, circling            | over the city                   | `aircraft.js`, `catalog.js`   |
| V14 | Yellow attack helicopter, circling | round the taller Roche tower    | `aircraft.js`, `catalog.js`   |
| V15 | Fireboat                           | Rhine                           | `boats.js`, `catalog.js`      |
| V16 | Police speedboat                   | Rhine                           | `boats.js`, `catalog.js`      |
| V17 | Traxxas DCB M41 and its crew       | Rhine off the Novartis Campus   | `m41.js`, `catalog.js`        |
| V18 | Cat Car                            | Kaserne                         | `catcar.js`, `catalog.js`     |
| V19 | Unicorn                            | Kannenfeldpark                  | `unicorn.js`, `catalog.js`    |
| V20 | Cargo bike with a family           | by the St. Johann ferry         | `cargobike.js`, `catalog.js`  |

## Traffic one rides along

| Id  | What                                                                  | Where      | File                          |
| --- | --------------------------------------------------------------------- | ---------- | ----------------------------- |
| T1  | Road vehicles: cars, SUVs, sports cars, vans, lorries, tippers, buses | roads      | `movers.js`, `vehicles.js`    |
| T2  | Trams                                                                 | tram lines | `movers.js`, `vehicles.js`    |
| T3  | Trains: S-Bahn, freight                                               | rail lines | `movers.js`, `vehicles.js`    |
| T4  | Ships: tankers, container ships, passenger ships, speedboats          | Rhine      | `ships.js`                    |
| T5  | The four ferries                                                      | Rhine      | `ferries.js`, `sites-data.js` |
| T6  | Line 50's double-articulated buses, articulated ones                  | roads      | `movers.js`, `vehicles.js`    |

## Effects

| What                                        | File            |
| ------------------------------------------- | --------------- |
| Explosions, scorch marks, falling buildings | `explosions.js` |
| Rockets, missiles, shells                   | `rockets.js`    |
| Splashes round wheels on the Rhine          | `splash.js`     |

## Every number

Each plate in the museum, so a number names one thing; `npm run inventory` checks this list and
the ids above against the plates. The variants and groups after a dash follow the order of their
places (`catalog.js`), spots (`museum.js`) or turns (`movers.js`, `ships.js`); a change there
renumbers them, so this list goes with it.

A click on a plate pins where its kind (or variant) is in the city, if it keeps to one place;
the bigger plate "Pins" pins or unpins all at once, below the biggest, "Museum".

| Id    | Plate                                                    |
| ----- | -------------------------------------------------------- |
| L1    | Basiliskbrunnen                                          |
| L2    | Dreiländereck                                            |
| L3-1  | Tower crane                                              |
| L3-2  | Tower crane                                              |
| S1    | Old man feeding swans                                    |
| S2    | Sunbathing, yoga and dancing                             |
| S3    | Men in Kleinbasel (all 30)                               |
| S4    | Women in Kleinbasel (all 16)                             |
| S5-1  | Friends dancing on the western Roche tower               |
| S5-2  | Friends dancing on the eastern Roche tower (other looks) |
| S6    | Girl on a bike and her sister                            |
| S7    | Football training                                        |
| S8    | Fasnacht clique                                          |
| A1-1  | Elephants                                                |
| A1-2  | Rhinos                                                   |
| A1-3  | Giraffes                                                 |
| A1-4  | Hippos                                                   |
| A1-5  | Zebras                                                   |
| A1-6  | Seals                                                    |
| A1-7  | Deer (twice in the city)                                 |
| A1-8  | Flamingos                                                |
| A1-9  | Boars (twice in the city)                                |
| A1-10 | Donkeys (twice in the city)                              |
| A1-11 | Chamois                                                  |
| A1-12 | Goats (three times in the city)                          |
| A1-13 | Foxes                                                    |
| A1-14 | Crocodile                                                |
| A1-15 | Monkeys                                                  |
| A1-16 | Penguins                                                 |
| A1-17 | Swans (twice in the city)                                |
| A1-18 | Ducks (three times in the city)                          |
| A1-19 | Geese                                                    |
| A1-20 | Wildcat                                                  |
| A1-21 | Lynx                                                     |
| A1-22 | Howling wolf (twice in the city)                         |
| A1-23 | Wolf (four times in the city)                            |
| A1-24 | Wisents (twice in the city)                              |
| A1-25 | Gray herons                                              |
| A1-26 | Great egrets                                             |
| A1-27 | Cormorants                                               |
| A1-28 | Albino roe deer                                          |
| A1-29 | Lions                                                    |
| A1-30 | Bison                                                    |
| A1-31 | Reindeer                                                 |
| A1-32 | Sable antelopes                                          |
| A1-33 | Wild asses                                               |
| A1-34 | Pelicans                                                 |
| A1-35 | Okapis                                                   |
| A1-36 | Llamas                                                   |
| A1-37 | Kangaroos                                                |
| A1-38 | Peacocks                                                 |
| A1-39 | Lesser kudus                                             |
| A1-40 | Ponies (twice in the city)                               |
| A1-41 | Zebus                                                    |
| A1-42 | Cheetahs                                                 |
| A1-43 | Ostriches                                                |
| A1-44 | Mouflons                                                 |
| A1-45 | Peacock goats                                            |
| A1-46 | Striped goats                                            |
| A1-47 | Heath sheep                                              |
| A1-48 | Storks                                                   |
| A1-49 | Woolly pigs                                              |
| A1-50 | Gorillas                                                 |
| A1-51 | Wild dogs                                                |
| A1-52 | Pygmy hippos                                             |
| A1-53 | Snow leopards                                            |
| A1-54 | King penguins                                            |
| A1-55 | Jays                                                     |
| A1-56 | Chimpanzees                                              |
| A1-57 | Pheasants                                                |
| A1-58 | Ruffed lemurs                                            |
| A1-59 | Orang-utans                                              |
| A1-60 | Macaques                                                 |
| A1-61 | Bald ibises                                              |
| A1-62 | Woolly monkeys                                           |
| A1-63 | Otters                                                   |
| A1-64 | Minipigs                                                 |
| A1-65 | Nutrias                                                  |
| A1-66 | Squirrel monkeys                                         |
| A1-67 | Ground hornbills                                         |
| A1-68 | Ring-tailed lemurs                                       |
| A1-69 | Muntjacs                                                 |
| A1-70 | Chickens (twice in the city)                             |
| A1-71 | Keas                                                     |
| A1-72 | Porcupines                                               |
| A1-73 | Ursons                                                   |
| A1-74 | Rabbits                                                  |
| A1-75 | Meerkats                                                 |
| A1-76 | Guinea pigs                                              |
| A1-77 | Frogs                                                    |
| A1-78 | Lizards                                                  |
| A1-79 | Eagle owl                                                |
| A2    | Whales (passing with the ships)                          |
| A3    | Sea serpent                                              |
| A4    | Birds                                                    |
| A5    | Basilisk                                                 |
| V1-1  | Police van                                               |
| V1-2  | Police van, unmarked                                     |
| V2    | Ambulance                                                |
| V3    | Fire truck                                               |
| V4-1  | Motorcycle                                               |
| V4-2  | Motorcycle, poison green                                 |
| V5    | Quad                                                     |
| V6    | Traxxas XRT                                              |
| V7    | Tank                                                     |
| V8    | Drone                                                    |
| V9    | Dinosaur                                                 |
| V10-1 | Rega helicopter H145                                     |
| V10-2 | Rega helicopter AW109                                    |
| V11   | Fighter jet                                              |
| V12   | UFO                                                      |
| V13   | Airliner                                                 |
| V14   | Attack helicopter                                        |
| V15   | Fireboat                                                 |
| V16   | Police boat                                              |
| V17   | Traxxas DCB M41                                          |
| V18   | Cat Car                                                  |
| V19   | Unicorn                                                  |
| V20   | Cargo bike                                               |
| T1-1  | Car                                                      |
| T1-2  | SUV                                                      |
| T1-3  | Sports car                                               |
| T1-4  | Van                                                      |
| T1-5  | Lorry                                                    |
| T1-6  | Tipper                                                   |
| T1-7  | Bus (after the Mercedes-Benz eCitaro)                    |
| T2-1  | Tram, BVB green (after the Siemens Combino)              |
| T2-2  | Tram, BLT yellow (after the Stadler Tango)               |
| T3-1  | S-Bahn train (after the SBB RABe 521)                    |
| T3-2  | Freight train (engine after the SBB Re 421)              |
| T4-1  | Tanker                                                   |
| T4-2  | Container ship                                           |
| T4-3  | Passenger ship                                           |
| T4-4  | Speedboat                                                |
| T5    | Ferry                                                    |
| T6-1  | Double-articulated bus (after the Hess lighTram 25)      |
| T6-2  | Articulated bus (after the Mercedes-Benz Citaro Euro VI) |
| P1    | Pedestrians                                              |
| P2    | Rhine swimmers (with swans)                              |
| P3-1  | Cyclists                                                 |
| P3-2  | Scooters                                                 |
