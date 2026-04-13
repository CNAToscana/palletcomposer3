import React, { useState } from "react";
import {
  Package,
  Truck,
  Layers,
  ListOrdered,
  CheckCircle2,
  AlertTriangle,
  Play,
  Info,
} from "lucide-react";

// --- CONFIGURAZIONE E COSTANTI ---
const PALLET_WIDTH = 80;
const PALLET_LENGTH = 120;

const CUSTOMER_COLORS = {
  "Cliente A (Bar Roma)": "#3b82f6",
  "Cliente B (Rist. Da Luigi)": "#ef4444",
  "Cliente C (Pub La Taverna)": "#10b981",
  "Cliente D (Hotel Sole)": "#f59e0b",
};

const PALETTE = [
  "#3b82f6",
  "#ef4444",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
];
const getCustomerColor = (customerName) => {
  if (CUSTOMER_COLORS[customerName]) return CUSTOMER_COLORS[customerName];
  let hash = 0;
  for (let i = 0; i < customerName.length; i++)
    hash = customerName.charCodeAt(i) + ((hash << 5) - hash);
  return PALETTE[Math.abs(hash) % PALETTE.length];
};

const shadeColor = (color, percent) => {
  if (!color) return "#000000";
  let R = parseInt(color.substring(1, 3), 16);
  let G = parseInt(color.substring(3, 5), 16);
  let B = parseInt(color.substring(5, 7), 16);
  R = parseInt((R * (100 + percent)) / 100);
  G = parseInt((G * (100 + percent)) / 100);
  B = parseInt((B * (100 + percent)) / 100);
  R = R < 255 ? R : 255;
  G = G < 255 ? G : 255;
  B = B < 255 ? B : 255;
  R = R < 0 ? 0 : R;
  G = G < 0 ? 0 : G;
  B = B < 0 ? 0 : B;
  const RR = R.toString(16).length == 1 ? "0" + R.toString(16) : R.toString(16);
  const GG = G.toString(16).length == 1 ? "0" + G.toString(16) : G.toString(16);
  const BB = B.toString(16).length == 1 ? "0" + B.toString(16) : B.toString(16);
  return "#" + RR + GG + BB;
};

// Dati di mock
const MOCK_BORDERÒ = [
  {
    id: "C1-1",
    desc: "Fusto Birra 50L",
    w: 40,
    l: 40,
    h: 60,
    weight: 60,
    customer: "Cliente (Grande)",
    fragile: false,
  },
  {
    id: "C1-2",
    desc: "Fusto Birra 50L",
    w: 40,
    l: 40,
    h: 60,
    weight: 60,
    customer: "Cliente (Grande)",
    fragile: false,
  },
  {
    id: "C1-3",
    desc: "Fusto Birra 50L",
    w: 40,
    l: 40,
    h: 60,
    weight: 60,
    customer: "Cliente (Grande)",
    fragile: false,
  },
  {
    id: "C1-4",
    desc: "Fusto Birra 30L",
    w: 40,
    l: 40,
    h: 60,
    weight: 35,
    customer: "Cliente (Grande)",
    fragile: false,
  },

  {
    id: "C2-1",
    desc: "Cassa Acqua Vetro",
    w: 30,
    l: 40,
    h: 30,
    weight: 20,
    customer: "Cliente (Piccolo)",
    fragile: false,
  },
  {
    id: "C2-2",
    desc: "Cassa Acqua Vetro",
    w: 30,
    l: 40,
    h: 30,
    weight: 20,
    customer: "Cliente (Piccolo)",
    fragile: false,
  },

  {
    id: "C3-1",
    desc: "Cartone Patatine",
    w: 40,
    l: 40,
    h: 30,
    weight: 3,
    customer: "Cliente 3 (Jolly Top)",
    fragile: true,
  },
];

const DEMO_CATALOG = [
  { desc: "Fusto Birra 30L", w: 40, l: 40, h: 60, weight: 35, fragile: false },
  { desc: "Fusto Birra 50L", w: 40, l: 40, h: 60, weight: 60, fragile: false },
  {
    desc: "Cassa Acqua Vetro",
    w: 30,
    l: 40,
    h: 30,
    weight: 20,
    fragile: false,
  },
  { desc: "Cartone Vino x6", w: 30, l: 20, h: 35, weight: 9, fragile: true },
  { desc: "Cartone Patatine", w: 40, l: 40, h: 30, weight: 3, fragile: true },
  { desc: "Scatola Bicchieri", w: 40, l: 30, h: 40, weight: 5, fragile: true },
  {
    desc: "Sacco Farina 25kg",
    w: 50,
    l: 30,
    h: 15,
    weight: 25,
    fragile: false,
  },
];

// --- CORE DELL'ALGORITMO (GRIGLIA DINAMICA A CELLE) ---
const calculateVerticalStratification = (items) => {
  const customers = [...new Set(items.map((i) => i.customer))];

  // 1. Profilazione Clienti
  const profiles = customers.map((c) => {
    const cItems = items.filter((i) => i.customer === c);
    const totalWeight = cItems.reduce((sum, i) => sum + i.weight, 0);
    // Calcoliamo il volume totale in cm cubi per assegnare le celle proporzionalmente
    const totalVolume = cItems.reduce((sum, i) => sum + i.w * i.l * i.h, 0);

    // Un cliente diventa Jolly Top se è molto leggero e non ha volumi enormi
    const isTopLayer =
      totalWeight <= 15 || (cItems.length <= 2 && totalWeight <= 20);

    return { c, totalWeight, totalVolume, isTopLayer, items: cItems };
  });

  let baseCustomers = profiles.filter((p) => !p.isTopLayer);
  const topCustomers = profiles.filter((p) => p.isTopLayer);

  if (baseCustomers.length === 0) {
    baseCustomers = [...topCustomers];
    topCustomers.length = 0;
  }

  if (baseCustomers.length > 6) {
    throw new Error(
      "Troppi clienti strutturali (max 6 colonne base per EPAL)."
    );
  }

  // 2. Assegnazione Dinamica Celle (Grid Snapping 40x40)
  // L'Epal è composto da 6 celle 40x40.
  const NUM_CELLS = 6;
  const totalBaseVol =
    baseCustomers.reduce((sum, c) => sum + c.totalVolume, 0) || 1;

  // Calcolo quote iniziali
  baseCustomers.forEach((c) => {
    c.cellsCount = 1; // Tutti hanno diritto ad almeno 1 cella (40x40 cm)
    c.quota = (c.totalVolume / totalBaseVol) * NUM_CELLS - 1;
  });

  // Distribuzione celle rimanenti a chi ha la quota volume più alta
  let availableCells = NUM_CELLS - baseCustomers.length;
  while (availableCells > 0) {
    baseCustomers.sort((a, b) => b.quota - a.quota);
    baseCustomers[0].cellsCount++;
    baseCustomers[0].quota -= 1;
    availableCells--;
  }

  // Mappa delle 6 coordinate della griglia
  const gridCoordinates = [
    { x: 0, y: 0 },
    { x: 40, y: 0 },
    { x: 0, y: 40 },
    { x: 40, y: 40 },
    { x: 0, y: 80 },
    { x: 40, y: 80 },
  ];

  let currentCellIndex = 0;

  // Assegnazione fisica delle celle e creazione della "Maschera a terra"
  baseCustomers.forEach((c) => {
    c.assignedCells = [];
    c.mask = Array(PALLET_WIDTH)
      .fill(false)
      .map(() => Array(PALLET_LENGTH).fill(false));

    for (let i = 0; i < c.cellsCount; i++) {
      const cell = gridCoordinates[currentCellIndex];
      c.assignedCells.push(cell);
      // Disegna la maschera per i controlli di collisione
      for (let ix = cell.x; ix < cell.x + 40; ix++) {
        for (let iy = cell.y; iy < cell.y + 40; iy++) {
          if (ix < PALLET_WIDTH && iy < PALLET_LENGTH) c.mask[ix][iy] = true;
        }
      }
      currentCellIndex++;
    }
  });

  const packedItems = [];
  const sequence = [];
  const heightMap = Array(PALLET_WIDTH)
    .fill(0)
    .map(() => Array(PALLET_LENGTH).fill(0));

  // Funzione per posizionare i colli
  const placeItemsForProfile = (profile) => {
    profile.items.sort((a, b) => {
      if (a.fragile !== b.fragile) return a.fragile ? 1 : -1;
      return b.weight - a.weight;
    });

    profile.items.forEach((item) => {
      let bestX = -1,
        bestY = -1,
        bestZ = Infinity;
      let finalW = item.w,
        finalL = item.l;

      const STEP = 2; // Scansione di precisione

      const findPosition = (testW, testL) => {
        let lx = -1,
          ly = -1,
          lz = Infinity;

        for (let x = 0; x <= PALLET_WIDTH - testW; x += STEP) {
          for (let y = 0; y <= PALLET_LENGTH - testL; y += STEP) {
            // SE E' UN CLIENTE BASE: Deve rispettare rigorosamente la sua Maschera assegnata
            if (!profile.isTopLayer) {
              // Controlla gli angoli estremi del pacco per assicurarsi che cada nella zona del cliente
              if (
                !profile.mask[x][y] ||
                !profile.mask[x + testW - 1][y] ||
                !profile.mask[x][y + testL - 1] ||
                !profile.mask[x + testW - 1][y + testL - 1]
              ) {
                continue; // Posizione scartata, invade un altro cliente
              }
            }

            let maxZArea = 0;
            // Controlla l'altezza su tutta la superficie occupata dal pacco
            for (let i = x; i < x + testW; i += 5) {
              for (let j = y; j < y + testL; j += 5) {
                if (heightMap[i][j] > maxZArea) maxZArea = heightMap[i][j];
              }
            }

            if (maxZArea < lz) {
              lz = maxZArea;
              lx = x;
              ly = y;
            }
          }
        }
        return { x: lx, y: ly, z: lz, w: testW, l: testL };
      };

      const p1 = findPosition(item.w, item.l);
      const p2 = findPosition(item.l, item.w);

      if (p1.z <= p2.z && p1.x !== -1) {
        bestX = p1.x;
        bestY = p1.y;
        bestZ = p1.z;
        finalW = p1.w;
        finalL = p1.l;
      } else if (p2.x !== -1) {
        bestX = p2.x;
        bestY = p2.y;
        bestZ = p2.z;
        finalW = p2.w;
        finalL = p2.l;
      } else {
        // Fallback di Sicurezza (se il collo è stranamente enorme e non entra nella griglia)
        bestX = profile.isTopLayer ? 0 : profile.assignedCells[0].x;
        bestY = profile.isTopLayer ? 0 : profile.assignedCells[0].y;
        finalW = item.w;
        finalL = item.l;
        bestZ = 0;
        for (let i = bestX; i < bestX + finalW; i++) {
          for (let j = bestY; j < bestY + finalL; j++) {
            if (i < 80 && j < 120 && heightMap[i][j] > bestZ)
              bestZ = heightMap[i][j];
          }
        }
      }

      // Aggiorna HeightMap Globale
      for (let ix = Math.floor(bestX); ix < Math.floor(bestX + finalW); ix++) {
        for (
          let iy = Math.floor(bestY);
          iy < Math.floor(bestY + finalL);
          iy++
        ) {
          if (ix >= 0 && ix < PALLET_WIDTH && iy >= 0 && iy < PALLET_LENGTH) {
            heightMap[ix][iy] = bestZ + item.h;
          }
        }
      }

      const placedItem = {
        ...item,
        posX: bestX,
        posY: bestY,
        posZ: bestZ,
        finalW,
        finalL,
      };
      packedItems.push(placedItem);
      sequence.push({ ...placedItem, stepNumber: sequence.length + 1 });
    });
  };

  // 3. Esecuzione Algoritmo
  baseCustomers.sort((a, b) => b.totalWeight - a.totalWeight);
  baseCustomers.forEach(placeItemsForProfile);
  topCustomers.forEach(placeItemsForProfile);

  return { packedItems, sequence, baseCustomers, topCustomers };
};

// --- COMPONENTI UI 3D ---
const Cube3D = ({
  w,
  h,
  d,
  x,
  y,
  z,
  color,
  text = "",
  isCurrentStep,
  scale,
}) => {
  if (w <= 0 || h <= 0 || d <= 0) return null;

  const sw = w * scale;
  const sh = h * scale;
  const sd = d * scale;
  const sx = x * scale;
  const sy = -y * scale;
  const sz = z * scale;

  const faceBase = {
    position: "absolute",
    left: 0,
    top: 0,
    border: isCurrentStep ? "3px solid #fbbf24" : "1px solid rgba(0,0,0,0.3)",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: `${Math.max(8, 12 * (scale / 2.5))}px`,
    color: "white",
    fontWeight: "bold",
    overflow: "hidden",
  };

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transform: `translate3d(${sx}px, ${sy}px, ${sz}px)`,
        transformStyle: "preserve-3d",
      }}
    >
      <div
        style={{
          ...faceBase,
          width: sw,
          height: sh,
          marginLeft: -sw / 2,
          marginTop: -sh / 2,
          transform: `rotateY(0deg) translateZ(${sd / 2}px)`,
          backgroundColor: shadeColor(color, -10),
        }}
      />
      <div
        style={{
          ...faceBase,
          width: sw,
          height: sh,
          marginLeft: -sw / 2,
          marginTop: -sh / 2,
          transform: `rotateY(180deg) translateZ(${sd / 2}px)`,
          backgroundColor: shadeColor(color, -20),
        }}
      />
      <div
        style={{
          ...faceBase,
          width: sd,
          height: sh,
          marginLeft: -sd / 2,
          marginTop: -sh / 2,
          transform: `rotateY(90deg) translateZ(${sw / 2}px)`,
          backgroundColor: shadeColor(color, -30),
        }}
      />
      <div
        style={{
          ...faceBase,
          width: sd,
          height: sh,
          marginLeft: -sd / 2,
          marginTop: -sh / 2,
          transform: `rotateY(-90deg) translateZ(${sw / 2}px)`,
          backgroundColor: shadeColor(color, -10),
        }}
      />
      <div
        style={{
          ...faceBase,
          width: sw,
          height: sd,
          marginLeft: -sw / 2,
          marginTop: -sd / 2,
          transform: `rotateX(90deg) translateZ(${sh / 2}px)`,
          backgroundColor: color,
        }}
      >
        {text}
      </div>
      <div
        style={{
          ...faceBase,
          width: sw,
          height: sd,
          marginLeft: -sw / 2,
          marginTop: -sd / 2,
          transform: `rotateX(-90deg) translateZ(${sh / 2}px)`,
          backgroundColor: shadeColor(color, -40),
        }}
      />
    </div>
  );
};

const Interactive3DPallet = ({ packedItems, stepIndex }) => {
  const [rot, setRot] = useState({ x: 25, y: -35 });
  const [zoom, setZoom] = useState(2.2);
  const [isDragging, setIsDragging] = useState(false);
  const [lastPos, setLastPos] = useState({ x: 0, y: 0 });

  const handlePointerDown = (e) => {
    setIsDragging(true);
    setLastPos({ x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastPos.x;
    const dy = e.clientY - lastPos.y;
    setRot((r) => ({
      x: Math.max(-20, Math.min(80, r.x - dy * 0.5)),
      y: r.y + dx * 0.5,
    }));
    setLastPos({ x: e.clientX, y: e.clientY });
  };

  const handlePointerUp = (e) => {
    setIsDragging(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const itemsToRender = packedItems.filter((_, idx) => idx <= stepIndex);
  itemsToRender.sort(
    (a, b) => a.posX + a.posY + a.posZ - (b.posX + b.posY + b.posZ)
  );

  return (
    <div
      className="w-full h-[500px] bg-slate-100 rounded-lg overflow-visible relative cursor-move select-none touch-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className="absolute top-4 right-4 flex flex-col gap-2 z-10">
        <button
          onClick={() => setZoom((z) => Math.min(z + 0.4, 4))}
          className="bg-white w-10 h-10 rounded-full shadow-md flex items-center justify-center hover:bg-slate-50 text-xl font-bold"
        >
          +
        </button>
        <button
          onClick={() => setZoom((z) => Math.max(z - 0.4, 1))}
          className="bg-white w-10 h-10 rounded-full shadow-md flex items-center justify-center hover:bg-slate-50 text-xl font-bold"
        >
          -
        </button>
      </div>

      <div className="absolute top-4 left-4 text-xs font-medium text-slate-500 bg-white/80 px-3 py-1.5 rounded-full pointer-events-none shadow-sm flex items-center gap-2">
        <span>🔄</span> Trascina per ruotare in 3D
      </div>

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "65%",
          perspective: "1500px",
          transformStyle: "preserve-3d",
        }}
      >
        <div
          style={{
            position: "relative",
            transformStyle: "preserve-3d",
            transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`,
            transition: isDragging ? "none" : "transform 0.1s ease-out",
          }}
        >
          <Cube3D
            w={PALLET_WIDTH}
            d={PALLET_LENGTH}
            h={15}
            x={0}
            y={-7.5}
            z={0}
            color="#c0965d"
            scale={zoom}
          />

          {/* Rimosso il codice che disegnava il grid a terra (linee tratteggiate) che causava i bug visivi dei muri azzurri */}

          {itemsToRender.map((item, idx) => {
            const isCurrentStep =
              idx === stepIndex && stepIndex !== packedItems.length - 1;
            const cx = item.posX + item.finalW / 2 - PALLET_WIDTH / 2;
            const cy = item.posZ + item.h / 2;
            const cz = item.posY + item.finalL / 2 - PALLET_LENGTH / 2;

            return (
              <Cube3D
                key={item.id}
                w={item.finalW}
                d={item.finalL}
                h={item.h}
                x={cx}
                y={cy}
                z={cz}
                color={getCustomerColor(item.customer)}
                text={item.id}
                isCurrentStep={isCurrentStep}
                scale={zoom}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

// --- MAIN APP COMPONENT ---
export default function App() {
  const [activeTab, setActiveTab] = useState("input");
  const [items, setItems] = useState([]);
  const [calculationResult, setCalculationResult] = useState(null);
  const [currentStep, setCurrentStep] = useState(-1);
  const [error, setError] = useState(null);

  const [newItem, setNewItem] = useState({
    id: "C1",
    desc: "",
    customer: "",
    w: 40,
    l: 40,
    h: 40,
    weight: 10,
    fragile: false,
    quantity: 1,
  });

  const handleCatalogSelect = (index) => {
    if (index === "") return;
    const prod = DEMO_CATALOG[Number(index)];
    setNewItem((prev) => ({
      ...prev,
      desc: prod.desc,
      w: prod.w,
      l: prod.l,
      h: prod.h,
      weight: prod.weight,
      fragile: prod.fragile,
    }));
  };

  const updateAndRecalculate = (newItems) => {
    setItems(newItems);
    if (calculationResult) {
      try {
        setError(null);
        if (newItems.length === 0) {
          setCalculationResult(null);
          return;
        }
        const result = calculateVerticalStratification(newItems);
        setCalculationResult(result);
        setCurrentStep(result.packedItems.length - 1);
      } catch (err) {
        setError(err.message);
        setCalculationResult(null);
        setActiveTab("input");
      }
    }
  };

  const handleAddItem = () => {
    if (!newItem.id || !newItem.desc || !newItem.customer) {
      setError("Compila tutti i campi per aggiungere un collo.");
      return;
    }

    const qty = Number(newItem.quantity) || 1;
    const itemsToAdd = [];

    for (let i = 0; i < qty; i++) {
      const generatedId = qty === 1 ? newItem.id : `${newItem.id}-${i + 1}`;
      itemsToAdd.push({
        ...newItem,
        id: generatedId,
        w: Number(newItem.w),
        l: Number(newItem.l),
        h: Number(newItem.h),
        weight: Number(newItem.weight),
      });
    }

    const updatedItems = [...items, ...itemsToAdd];
    updateAndRecalculate(updatedItems);
    setNewItem({
      ...newItem,
      id: `C${updatedItems.length + 1}`,
      desc: "",
      quantity: 1,
    });
    setError(null);
  };

  const handleRemoveItem = (idToRemove) => {
    const updatedItems = items.filter((item) => item.id !== idToRemove);
    updateAndRecalculate(updatedItems);
  };

  const runAlgorithm = () => {
    try {
      setError(null);
      if (items.length === 0) {
        setError(
          "Inserisci almeno un articolo nella lista prima di avviare l'elaborazione."
        );
        return;
      }
      const result = calculateVerticalStratification(items);
      setCalculationResult(result);
      setCurrentStep(result.packedItems.length - 1);
      setActiveTab("3d");
    } catch (err) {
      setError(err.message);
    }
  };

  const nextStep = () => {
    if (
      calculationResult &&
      currentStep < calculationResult.sequence.length - 1
    ) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const startPicking = () => {
    setActiveTab("picking");
    setCurrentStep(0);
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 font-sans text-slate-800">
      <header className="bg-white shadow-sm rounded-xl p-4 mb-4 flex items-center justify-between border-l-4 border-blue-600">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="text-blue-600" />
            Pallet Composer AI{" "}
            <span className="text-sm font-normal bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
              v4.0 Grid Allocation
            </span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Footprint Proporzionale 40x40 per Colonne Bilanciate
          </p>
        </div>
        <button
          onClick={runAlgorithm}
          className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-semibold flex items-center gap-2 shadow-sm"
        >
          <Play size={18} /> Avvia Elaborazione
        </button>
      </header>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4 rounded-lg flex items-start gap-3">
          <AlertTriangle className="text-red-500 shrink-0" />
          <p className="text-red-700 font-medium">{error}</p>
        </div>
      )}

      <div className="flex gap-2 mb-4">
        {[
          {
            id: "input",
            label: "1. Dati Input",
            icon: <ListOrdered size={18} />,
          },
          {
            id: "3d",
            label: "2. Analisi Pallet",
            icon: <Package size={18} />,
            disabled: !calculationResult,
          },
          {
            id: "picking",
            label: "3. Guida Carico",
            icon: <CheckCircle2 size={18} />,
            disabled: !calculationResult,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            disabled={tab.disabled}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 rounded-t-lg font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-white text-blue-700 border-t-2 border-blue-600 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]"
                : "bg-slate-200 text-slate-500 hover:bg-slate-300 disabled:opacity-50 disabled:cursor-not-allowed"
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-b-xl rounded-tr-xl shadow-md p-6 min-h-[600px]">
        {activeTab === "input" && (
          <div className="space-y-6">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-3 gap-2">
                <h3 className="text-md font-bold">Aggiungi Nuovo Collo</h3>
                <select
                  className="p-1.5 border border-slate-300 rounded-lg text-sm bg-white outline-none"
                  onChange={(e) => handleCatalogSelect(e.target.value)}
                  defaultValue=""
                >
                  <option value="" disabled>
                    ⚡ Seleziona dal Catalogo Prodotti...
                  </option>
                  {DEMO_CATALOG.map((prod, i) => (
                    <option key={i} value={i}>
                      {prod.desc} ({prod.w}x{prod.l}x{prod.h} cm - {prod.weight}{" "}
                      kg) {prod.fragile ? "⚠" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 lg:grid-cols-10 gap-3 items-end">
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    ID
                  </label>
                  <input
                    type="text"
                    value={newItem.id}
                    onChange={(e) =>
                      setNewItem({ ...newItem, id: e.target.value })
                    }
                    className="w-full p-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Descrizione
                  </label>
                  <input
                    type="text"
                    value={newItem.desc}
                    onChange={(e) =>
                      setNewItem({ ...newItem, desc: e.target.value })
                    }
                    className="w-full p-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Cliente
                  </label>
                  <input
                    type="text"
                    value={newItem.customer}
                    onChange={(e) =>
                      setNewItem({ ...newItem, customer: e.target.value })
                    }
                    className="w-full p-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    LxPxH (cm)
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      value={newItem.w}
                      onChange={(e) =>
                        setNewItem({ ...newItem, w: e.target.value })
                      }
                      className="w-1/3 p-2 border border-slate-300 rounded text-xs px-1"
                    />
                    <input
                      type="number"
                      value={newItem.l}
                      onChange={(e) =>
                        setNewItem({ ...newItem, l: e.target.value })
                      }
                      className="w-1/3 p-2 border border-slate-300 rounded text-xs px-1"
                    />
                    <input
                      type="number"
                      value={newItem.h}
                      onChange={(e) =>
                        setNewItem({ ...newItem, h: e.target.value })
                      }
                      className="w-1/3 p-2 border border-slate-300 rounded text-xs px-1"
                    />
                  </div>
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Peso (kg)
                  </label>
                  <input
                    type="number"
                    value={newItem.weight}
                    onChange={(e) =>
                      setNewItem({ ...newItem, weight: e.target.value })
                    }
                    className="w-full p-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Q.tà
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={newItem.quantity}
                    onChange={(e) =>
                      setNewItem({ ...newItem, quantity: e.target.value })
                    }
                    className="w-full p-2 border border-slate-300 rounded text-sm font-bold text-blue-700"
                  />
                </div>
                <div className="col-span-1 flex items-center justify-between pb-2">
                  <label className="flex items-center gap-2 text-sm cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={newItem.fragile}
                      onChange={(e) =>
                        setNewItem({ ...newItem, fragile: e.target.checked })
                      }
                      className="rounded"
                    />{" "}
                    Fragile
                  </label>
                </div>
              </div>
              <button
                onClick={handleAddItem}
                className="mt-4 bg-slate-800 hover:bg-slate-900 text-white px-5 py-2 rounded-lg text-sm font-bold"
              >
                + Aggiungi
              </button>
            </div>

            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold">Borderò di Carico</h2>
                <div className="flex gap-4 items-center">
                  <button
                    onClick={() => updateAndRecalculate(MOCK_BORDERÒ)}
                    className="text-sm text-blue-600 hover:text-blue-800 font-medium border border-blue-200 px-2 py-1 rounded bg-blue-50"
                  >
                    Dati Demo
                  </button>
                  <button
                    onClick={() => updateAndRecalculate([])}
                    className="text-sm text-red-600 hover:text-red-800 font-medium border border-red-200 px-2 py-1 rounded bg-red-50"
                  >
                    Svuota Lista
                  </button>
                  <div className="text-sm bg-slate-100 px-3 py-1 rounded text-slate-600 font-medium border border-slate-200">
                    Totale: {items.length} Colli
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-3 border-b">ID</th>
                      <th className="p-3 border-b">Descrizione</th>
                      <th className="p-3 border-b">Cliente</th>
                      <th className="p-3 border-b">Dim.</th>
                      <th className="p-3 border-b">Peso</th>
                      <th className="p-3 border-b">Azione</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b last:border-0 hover:bg-slate-50"
                      >
                        <td className="p-3 font-semibold">{item.id}</td>
                        <td className="p-3">
                          {item.desc}{" "}
                          {item.fragile && (
                            <span className="text-amber-500 font-bold ml-2">
                              ⚠
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <span
                            className="px-2 py-1 rounded-full text-xs text-white"
                            style={{
                              backgroundColor: getCustomerColor(item.customer),
                            }}
                          >
                            {item.customer}
                          </span>
                        </td>
                        <td className="p-3">
                          {item.w}x{item.l}x{item.h}
                        </td>
                        <td className="p-3">{item.weight} kg</td>
                        <td className="p-3">
                          <button
                            onClick={() => handleRemoveItem(item.id)}
                            className="text-red-500 font-medium"
                          >
                            Rimuovi
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "3d" && calculationResult && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="col-span-2">
              <div className="border border-slate-200 rounded-xl overflow-hidden relative shadow-inner">
                <Interactive3DPallet
                  packedItems={calculationResult.packedItems}
                  stepIndex={currentStep}
                />
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm px-4 py-2 rounded-full shadow-lg border border-slate-200 flex items-center gap-4 z-20">
                  <button
                    onClick={() =>
                      setCurrentStep(calculationResult.packedItems.length - 1)
                    }
                    className="text-sm font-medium hover:text-blue-600"
                  >
                    Mostra Completo
                  </button>
                  <div className="w-px h-4 bg-slate-300"></div>
                  <button
                    onClick={startPicking}
                    className="text-sm font-medium text-green-600 hover:text-green-700 flex items-center gap-1"
                  >
                    <Play size={14} /> Avvia Guida
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 mb-4">
                <h3 className="font-bold mb-3 flex items-center gap-2">
                  <Truck size={18} /> Struttura del Pallet
                </h3>

                <h4 className="text-xs font-bold uppercase text-slate-500 mb-2 mt-4">
                  1. Colonne Base (Area Proporzionale)
                </h4>
                <div className="space-y-2">
                  {calculationResult.baseCustomers.map((prof, index) => (
                    <div
                      key={prof.c}
                      className="flex flex-col p-2 bg-white rounded border border-slate-200 shadow-sm relative overflow-hidden"
                    >
                      <div
                        className="absolute left-0 top-0 bottom-0 w-1"
                        style={{ backgroundColor: getCustomerColor(prof.c) }}
                      ></div>
                      <div className="flex justify-between items-center pl-3">
                        <span className="text-sm font-bold text-slate-700">
                          {prof.c}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {prof.totalWeight} kg
                        </span>
                      </div>
                      <div className="pl-3 text-[11px] text-slate-400 mt-0.5">
                        Assegnate {prof.cellsCount} celle (su 6) •{" "}
                        {prof.items.length} colli
                      </div>
                    </div>
                  ))}
                </div>

                {calculationResult.topCustomers.length > 0 && (
                  <>
                    <h4 className="text-xs font-bold uppercase text-amber-600 mb-2 mt-4 flex items-center gap-1">
                      <Info size={14} /> 2. Top Layers (Jolly)
                    </h4>
                    <div className="space-y-2">
                      {calculationResult.topCustomers.map((prof) => (
                        <div
                          key={prof.c}
                          className="flex flex-col p-2 bg-amber-50 rounded border border-amber-200 shadow-sm relative overflow-hidden"
                        >
                          <div
                            className="absolute left-0 top-0 bottom-0 w-1"
                            style={{
                              backgroundColor: getCustomerColor(prof.c),
                            }}
                          ></div>
                          <div className="flex justify-between items-center pl-3">
                            <span className="text-sm font-bold text-amber-900">
                              {prof.c}
                            </span>
                            <span className="text-xs font-medium text-amber-700">
                              {prof.totalWeight} kg
                            </span>
                          </div>
                          <div className="pl-3 text-[11px] text-amber-600 mt-0.5">
                            Sopra le colonne • {prof.items.length} colli
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === "picking" && calculationResult && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* LISTA PRELIEVI - COLONNA SINISTRA */}
            <div className="md:col-span-5 lg:col-span-4">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold">Guida Palmare</h2>
                <span className="text-sm bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-medium">
                  Step {currentStep + 1} di {calculationResult.sequence.length}
                </span>
              </div>
              <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2 pb-10">
                {calculationResult.sequence.map((item, idx) => (
                  <div
                    key={item.id}
                    onClick={() => setCurrentStep(idx)}
                    className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex gap-4 ${
                      idx === currentStep
                        ? "border-blue-500 bg-blue-50 shadow-md"
                        : idx < currentStep
                        ? "border-slate-200 bg-slate-50 opacity-60"
                        : "border-slate-100 bg-white hover:border-blue-200"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-bold text-lg ${
                        idx === currentStep
                          ? "bg-blue-500 text-white"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <h4 className="font-bold text-slate-800">
                          {item.desc}
                        </h4>
                      </div>
                      <div className="text-xs text-slate-500 mb-1">
                        ID: {item.id}
                      </div>
                      <div className="mb-2">
                        <span
                          className="text-xs font-bold px-2 py-1 rounded"
                          style={{
                            backgroundColor: getCustomerColor(item.customer),
                            color: "white",
                          }}
                        >
                          {item.customer}
                        </span>
                      </div>
                      <div className="text-sm text-slate-600 flex gap-3">
                        <span>
                          Peso: <strong>{item.weight} kg</strong>
                        </span>
                        {item.fragile && (
                          <span className="text-amber-600 font-medium">
                            ⚠ Fragile
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* VISORE 3D E CONTROLLI - COLONNA DESTRA (STICKY) */}
            <div className="md:col-span-7 lg:col-span-8 bg-slate-50 rounded-xl border border-slate-200 p-4 flex flex-col sticky top-4">
              <h3 className="font-bold text-center mb-2">
                Posizionamento Richiesto
              </h3>
              <div className="flex-1 rounded-xl border border-slate-200 bg-white min-h-[450px]">
                <Interactive3DPallet
                  packedItems={calculationResult.packedItems}
                  stepIndex={currentStep}
                />
              </div>

              <div className="flex justify-between items-center mt-4 p-4 bg-white rounded-lg border border-slate-200 shadow-sm">
                <button
                  onClick={prevStep}
                  disabled={currentStep === 0}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-medium disabled:opacity-50"
                >
                  Indietro
                </button>
                <div className="text-center">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">
                    Azione
                  </p>
                  <p className="font-bold text-lg text-blue-600">
                    Preleva: {calculationResult.sequence[currentStep]?.id}
                  </p>
                </div>
                <button
                  onClick={nextStep}
                  disabled={
                    currentStep === calculationResult.sequence.length - 1
                  }
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg font-bold shadow disabled:bg-slate-300"
                >
                  Conferma & Avanti
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
