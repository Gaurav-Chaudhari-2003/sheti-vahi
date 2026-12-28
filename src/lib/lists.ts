/** Ready-made choices. Anything else can be typed, and is offered again next time. */
export const CROPS = ["केळी", "हरभरा", "कापूस", "मका", "गहू", "सोयाबीन", "ऊस", "कांदा", "तूर", "ज्वारी"];

export const KINDS = ["खत", "फवारणी", "मजुरी", "ट्रॅक्टर", "रोटर", "टिलर", "बियाणं / रोपं", "पाणी", "इतर"];

/** Kinds where something is put on the crop, so name and quantity matter. */
export const MATERIAL_KINDS = ["खत", "फवारणी", "बियाणं / रोपं"];
export const LABOUR = "मजुरी";

export const ITEMS: Record<string, string[]> = {
  खत: ["NPK", "युरिया", "DAP", "पोटॅश", "12:61:00", "19:19:19", "0:52:34", "13:0:45", "शेणखत", "ह्युमिक अ‍ॅसिड", "मायक्रोन्यूट्रिएंट"],
  फवारणी: ["बोरॉन", "मायक्रोन्यूट्रिएंट", "12:61:00", "0:52:34", "कीटकनाशक", "बुरशीनाशक"],
  "बियाणं / रोपं": ["बियाणं", "रोपं"],
};

export const REASONS = ["वाढीसाठी", "मुळांसाठी", "बुंधा जाड होण्यासाठी", "फुलांसाठी", "फळ / घड भरण्यासाठी", "किडीसाठी", "रोगासाठी"];

export const UNITS = ["किलो", "ग्रॅम", "लिटर", "मिली", "पोती", "ट्रॉली", "नग"];

export const SALE_ITEMS = ["माल", "चारा"];
export const SALE_UNITS = ["क्विंटल", "किलो", "टन", "नग"];
