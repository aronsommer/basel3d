// Everything set by hand on a building, all here, by its swissBUILDINGS3D gml:id (Transform in the
// Dev panel shows a building's): roof, wall (sRGB) and facade (src/facade.js) over its colors in
// tools/colors.json (tools/buildings.mjs); fix: its roof made whole from its lod2Solid
// (tools/buildings.mjs); name: for the viewer, which gets its number by that name
// (src/houses-data.js, written by tools/compact.mjs), as it numbers buildings anew each time.
// Not here: graffiti find their wall by their place (src/graffiti.js), as they are sprayed in the
// viewer; what is destroyed is kept by number while the models' hashes stay (src/main.js); bridges
// have no gml:id.
import { GRAY } from "../src/firestation.js";

export const HOUSES = new Map(); // gml:id -> { roof, wall, facade, fix, name }
const set = (fields, ...ids) => {
  for (const id of ids) HOUSES.set(id, { ...HOUSES.get(id), ...fields });
};

// RoofSurfaces missing parts their lod2Solid has.
set(
  { fix: true },
  "ID_102DE3C6-0A90-4C34-ADF8-CD0B292C690F", // Klingentalkirche, its east end
  "ID_8E6A6292-1206-44F6-80A7-EF8EFFA01DD1", // LV95 2612556, 1268752
  "ID_4620D3C0-E2C7-41A8-9ACF-209F87839DD6", // LV95 2611637, 1267011
  "ID_38F556E0-5CBD-4896-9CC9-1FC4A9742FD4", // LV95 2609570, 1267229
  "ID_79CF438C-1481-4C35-986F-D2AAF92D8486", // LV95 2611615, 1267835
  "ID_B3DBA783-9330-460A-9076-3305402D17C7", // LV95 2611490, 1266810
  "ID_111FA989-E913-44F9-967C-22C7E265FA65", // LV95 2610500, 1266790
  "ID_375CB48C-B1B3-439A-B129-CE6C63D6D0C8", // LV95 2612135, 1266811
  "ID_DA56AA05-3F70-4296-96F0-ED186E2E49C1", // LV95 2610726, 1267570
);

// St. Jakob-Park in FC Basel's red and blue, its pitch lit by night (src/floodlight.js).
set(
  { roof: "#d51f2a", wall: "#1d3fbf", name: "stadium" },
  "ID_6CF93D8B-7F84-4B58-858A-5CC405771139",
);
// Roche's site (landuse=industrial "Roche" in OSM): white walls as its towers, so they show as one
// company's.
set(
  { wall: "#f4f4f2" },
  "ID_1A11BB2D-0506-41C9-8939-A53EEF593152",
  "ID_4A0A36DD-535A-4A5C-A65C-5212F5340033",
  "ID_B19E02D3-93C0-41C8-86F7-6281A3878AB4",
  "ID_B8F631EC-9157-45E8-9234-6DA34AAB3DAA",
  "ID_3BBDB0D0-6BF0-4868-B531-EC97F2F3F760",
  "ID_927BA941-5F00-4DB6-9C5E-6DDED0644597",
  "ID_00A1CC7C-199D-47C2-8E75-64F88E157DCE",
  "ID_93CC9D70-A672-43F5-A055-4C4AB9DB44CC",
  "ID_038CF879-0D3A-4029-84A2-5536D806A080",
  "ID_5C364AD7-FE1E-4743-8D70-8E53DC0DAFC3",
  "ID_1FF8D30D-39F2-4996-B8F4-03C843F8A425",
  "ID_C96A574A-11B8-4036-B498-BF130293EDE2",
  "ID_46150B1A-84DC-45A8-AF2E-693AA5646323",
  "ID_BFD97138-DDB5-48EB-A5E4-D5D165F358A2",
  "ID_9152C25C-4CAF-4EA6-AB8F-D7F355A78ED7",
  "ID_964A55F8-3C3A-4229-85FF-B1E6F978428C",
  "ID_8142BD40-F49D-45D8-909B-FE2F163DB091",
  "ID_82BA4323-20D2-49B6-835C-11C650121735",
  "ID_CF94FAAE-117A-446B-A5D6-1D82B4514ECC",
  "ID_AB24DAA9-3373-4035-8329-80B4F5D30877",
  "ID_FD0E1676-3117-4FC8-97D0-5D2EC0B1DC01",
  "ID_DA7F1315-F556-481B-8F84-9C309A20E636",
  "ID_B7C0B7E0-061C-44D7-9AA4-AB2E0619A3A1",
  "ID_81334D04-564A-45C7-B416-BE15CAEF911F",
  "ID_69B758A4-250C-4F0D-8D68-1CB028B0F380",
  "ID_1ED67BC4-DBA0-4E81-A82E-F40FA61E908C",
  "ID_371EA665-9A2B-4A2F-B3FB-7BD854BBC8F6",
  "ID_431B4585-2AA0-4B6B-86F0-32B8AF0C743E",
  "ID_4E7A998A-32CF-41DD-A99E-67AC751CEEBA",
  "ID_963E73AF-A9AD-4EA1-8EAB-8EE9B01BCF7F",
  "ID_E8055928-B01D-4014-A87D-4F835460D4B8",
  "ID_E362015D-C270-413A-AE3F-9395ADBA9F87",
  "ID_B2FBA454-D331-41FC-8D2D-0792FE25B3E1",
  "ID_CC616C61-5EE8-4F20-8EBF-0051F38269E3",
  "ID_9B67ED4D-F10B-472E-A5CB-70434DC8E9C5",
  "ID_990C33BD-6AB4-4211-A666-FEE25CB8FA12",
  "ID_8864A802-9F7F-4027-8856-E7C5FA2A0F60",
  "ID_5446F2BC-7220-4FA4-BDD5-63CD44C09A23",
  "ID_0458FC60-0DD9-4F89-8A91-07DE0FD74F12",
  "ID_01DA270E-5FA8-4021-B510-5FC7CED3692B",
  "ID_DE13E476-3A6B-46BB-80EB-7F18D9897A42",
  "ID_65A50A2F-6044-43C4-A22D-0A7BA723FB0C",
  "ID_A5100AC7-2855-41C0-B639-BD3C8743943E",
);
// Its green roof gray as another's (LV95 2612855.8, 1267667.0).
set({ roof: "#655d5a" }, "ID_BFD97138-DDB5-48EB-A5E4-D5D165F358A2");
// Its towers, the friends dancing on their roofs (src/catalog.js, P08 and P09).
set({ name: "rocheTowerWest" }, "ID_1FF8D30D-39F2-4996-B8F4-03C843F8A425");
set({ name: "rocheTowerEast" }, "ID_69B758A4-250C-4F0D-8D68-1CB028B0F380");

// Basel SBB: its platform roofs as dark as the building's at LV95 2611386.8, 1266248.2, their walls
// as beige as the station building's; that building with its front and clocks (src/station.js).
set({ roof: "#6a696a", wall: "#ded3bd" }, "ID_178E41B7-D6D3-47B9-9695-C2482B588885");
set({ name: "station" }, "ID_79BC92AE-519C-4AE8-A3EE-4D5B0D6E838F");

// The Badischer Bahnhof's platform roofs as dark as its building's roof; that building with
// old-town windows in light surrounds and without shutters (style 0, seed 1), not a hall's none.
set(
  { roof: "#736d6a" },
  "ID_A2E452E8-EFC1-4A4B-A304-8E811F551F7E",
  "ID_D9C5AB41-C090-47BF-A323-A9167F1BE3BF",
  "ID_7D5C039A-88CE-4BEE-BB07-789367B09127",
  "ID_74DD2A42-E6BD-4BB4-81E9-E05F86DAFCDB",
  "ID_97C4F168-2981-4C2D-8C9C-FEFE8E0ACBB8",
  "ID_D1F2DF6C-80D0-42A3-9AA4-2A180AAD30C0",
  "ID_40E628BB-3A46-4A1A-83F9-9B48AEDBE4C6",
  "ID_734A225B-DE55-4B24-9225-CDABE3AE0DE9",
  "ID_2F2F13D9-62A3-4722-80F9-F0F0581B8DD2",
);
set({ facade: 1 << 5 }, "ID_70D60BF5-5F5A-4B8E-B7E6-5A1794E3E88D");

// The fire station's two buildings gray, with its gates and name on their fronts
// (src/firestation.js): the one at WGS84 47.556286, 7.58316 and the long one at 47.556228,
// 7.582426, whose wings are one building with it.
set({ wall: GRAY, name: "fireStation" }, "ID_BA1919CD-93BA-4D57-A7E0-205940387A2E");
set({ wall: GRAY, name: "fireStationLong" }, "ID_91774E84-D5C9-401B-B99F-CC733644A70A");

// The Münster, its pride flags on its spires; the Elisabethenkirche, in the rainbow's stripes.
set({ name: "munster" }, "ID_A2683D37-9FFB-450E-8117-637EC6016F6B");
set({ name: "elisabethen" }, "ID_DEE9D00F-5C58-42FF-8E70-CFC98B7B4E11");
// The Käppelijoch, on the Mittlere Brücke: it falls with the bridge.
set({ name: "joch" }, "ID_1CE42FD2-4F5F-433D-AAE9-F8513D7AA724");
// The Universitätsspital, the Rega's helipads on its roof (src/catalog.js, V21 and V22); the BIZ
// tower, the fighter jet on its roof (V25).
set({ name: "rega" }, "ID_5EEBEA27-69B4-4078-8DCE-21FD1902A9CC");
set({ name: "biz" }, "ID_A7DE6D5C-97E1-404E-8AD0-7D3EF42E5972");
// The Novartis Pavillon: its text field closes with it (src/pavilion.js).
set({ name: "pavilion" }, "ID_B4D7500E-D9D4-41BD-8FEF-16453FACA80F");
