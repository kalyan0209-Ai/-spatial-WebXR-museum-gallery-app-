import * as xb from 'xrblocks';
import { EXHIBITS, EXHIBIT_MAP, getExhibitsByWing } from './catalog';
import type { ExhibitId, LightingPreset, WingId } from './types';

export interface MuseumUIState {
  wing: WingId;
  primaryId: ExhibitId;
  secondaryId: ExhibitId;
  scaleMultiplier: number;
  autoRotate: boolean;
  compareMode: boolean;
  trueScale: boolean;
  blueprintMode: boolean;
  showDetails: boolean;
  lighting: LightingPreset;
  primaryScaleRatio: string;
  secondaryScaleRatio: string;
  comparisonNote: string;
}

export interface MuseumUICallbacks {
  onSelectWing: (wing: WingId) => void;
  onSelectExhibit: (id: ExhibitId) => void;
  onSelectCompare: (id: ExhibitId) => void;
  onScaleChange: (value: number) => void;
  onToggleAutoRotate: (checked: boolean) => void;
  onToggleCompare: (checked: boolean) => void;
  onToggleTrueScale: (checked: boolean) => void;
  onToggleBlueprint: (checked: boolean) => void;
  onToggleDetails: (checked: boolean) => void;
  onSelectLighting: (preset: LightingPreset) => void;
  onResetPose: () => void;
}

export interface MuseumUI {
  curatorCard: xb.UICard;
  inspectorCard: xb.UICard;
  plaqueCard: xb.UICard;
  sync: (state: MuseumUIState) => void;
}

const BRASS = '#d8b46a';
const BRASS_SOFT = 'rgba(216, 180, 106, 0.22)';
const BRASS_BORDER = 'rgba(216, 180, 106, 0.45)';
const SURFACE_BG = 'rgba(17, 20, 27, 0.90)';
const PANEL_BG = 'rgba(28, 32, 42, 0.85)';
const TEXT_MAIN = '#f5f0e6';
const TEXT_MUTED = '#b7b0a2';

function applyMuseumTheme(): void {
  xb.ui.theme = 'highContrast';
  xb.ui.setTheme({
    borderRadius: 20,
    colors: {
      surface: SURFACE_BG,
      raisedSurface: 'rgba(34, 39, 51, 0.92)',
      primary: BRASS,
      primaryText: '#14161c',
      text: TEXT_MAIN,
      secondaryText: TEXT_MUTED,
      outline: 'rgba(216, 180, 106, 0.28)',
      sliderTrack: 'rgba(255, 255, 255, 0.16)',
      disabledSurface: 'rgba(40, 44, 52, 0.5)',
      disabledText: 'rgba(183, 176, 162, 0.45)',
    },
    styles: {
      button: {
        borderRadius: 12,
        paddingLeft: 12,
        paddingRight: 12,
        paddingTop: 8,
        paddingBottom: 8,
        fontSize: 15,
        backgroundColor: 'rgba(40, 46, 58, 0.92)',
        color: TEXT_MAIN,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        ':hover': {
          backgroundColor: 'rgba(66, 72, 86, 0.96)',
        },
      },
      toggle: {
        ':checked': {
          backgroundColor: BRASS,
          color: '#14161c',
        },
      },
    },
  });
}

function statCell(label: string): { panel: xb.UIPanel; valueText: xb.UIText } {
  const valueText = new xb.UIText({
    text: '—',
    style: { fontSize: 17, fontWeight: 'bold', color: TEXT_MAIN },
  });
  const panel = new xb.UIPanel({
    style: {
      flexGrow: 1,
      flexBasis: 0,
      flexDirection: 'column',
      gap: 2,
      padding: 10,
      borderRadius: 12,
      backgroundColor: PANEL_BG,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.06)',
    },
    children: [
      new xb.UIText({
        text: label,
        style: { fontSize: 12, color: BRASS, fontWeight: 'bold' },
      }),
      valueText,
    ],
  });
  return { panel, valueText };
}

function toggleRow(label: string, checked: boolean, onChange: (c: boolean) => void): {
  row: xb.UIPanel;
  labelText: xb.UIText;
  toggle: xb.UIToggle;
} {
  const labelText = new xb.UIText({
    text: label,
    style: { fontSize: 16, color: TEXT_MAIN },
  });
  const toggle = new xb.UIToggle({
    ariaLabel: label,
    checked,
    onChange,
  });
  const row = new xb.UIPanel({
    style: {
      width: '100%',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: 2,
      paddingBottom: 2,
    },
    children: [labelText, toggle],
  });
  return { row, labelText, toggle };
}

export function createMuseumUI(callbacks: MuseumUICallbacks): MuseumUI {
  applyMuseumTheme();

  // --- LEFT CARD: CURATOR & EXHIBITS ---
  const landmarksBtn = new xb.UIButton({
    label: 'Landmarks',
    style: { flexGrow: 1, fontSize: 15 },
    onClick: () => callbacks.onSelectWing('landmarks'),
  });
  const planetsBtn = new xb.UIButton({
    label: 'Planets',
    style: { flexGrow: 1, fontSize: 15 },
    onClick: () => callbacks.onSelectWing('planets'),
  });

  // Fixed pool of 5 exhibit selector buttons (updated cleanly in place when wing changes)
  const slotIds: ExhibitId[] = ['eiffel', 'pyramid', 'parthenon', 'taj', 'colosseum'];
  const slotButtons = slotIds.map(
    (id, index) =>
      new xb.UIButton({
        label: EXHIBIT_MAP[id].shortName,
        style: {
          flexGrow: 1,
          flexBasis: 0,
          fontSize: 13,
          paddingLeft: 8,
          paddingRight: 8,
          paddingTop: 7,
          paddingBottom: 7,
        },
        onClick: () => callbacks.onSelectExhibit(slotIds[index]),
      }),
  );

  const exhibitTitle = new xb.UIText({
    text: 'Eiffel Tower',
    style: { fontSize: 28, fontWeight: 'bold', color: TEXT_MAIN },
  });
  const exhibitSubtitle = new xb.UIText({
    text: 'Paris, France',
    style: { fontSize: 15, color: BRASS },
  });

  const statDim = statCell('REAL SIZE');
  const statRatio = statCell('DISPLAY SCALE');
  const statEra = statCell('ERA / AGE');
  const statMat = statCell('MATERIAL');

  const exhibitDesc = new xb.UIText({
    text: '',
    style: {
      width: '100%',
      fontSize: 15,
      lineHeight: 1.38,
      color: TEXT_MUTED,
    },
  });

  const compareBannerText = new xb.UIText({
    text: '',
    style: { fontSize: 14, color: '#f3d893', lineHeight: 1.3 },
  });
  const compareBanner = new xb.UIPanel({
    style: {
      width: '100%',
      padding: 10,
      borderRadius: 12,
      backgroundColor: BRASS_SOFT,
      borderWidth: 1,
      borderColor: BRASS_BORDER,
    },
    children: [compareBannerText],
  });
  compareBanner.visible = false;

  const curatorCard = new xb.UICard({
    size: { width: 0.56, height: 'auto' },
    manipulation: true,
    edge: true,
    style: {
      flexDirection: 'column',
      gap: 12,
      padding: 20,
      borderWidth: 1,
      borderColor: BRASS_BORDER,
    },
    children: [
      new xb.UIPanel({
        style: {
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        },
        children: [
          new xb.UIText({
            text: 'MERIDIAN MUSEUM',
            style: { fontSize: 13, fontWeight: 'bold', color: BRASS },
          }),
          new xb.UIText({
            text: 'COLLECTION',
            style: { fontSize: 12, color: TEXT_MUTED },
          }),
        ],
      }),
      new xb.UIPanel({
        style: { width: '100%', flexDirection: 'row', gap: 8 },
        children: [landmarksBtn, planetsBtn],
      }),
      new xb.UIPanel({
        style: {
          width: '100%',
          flexDirection: 'column',
          gap: 6,
        },
        children: [
          new xb.UIPanel({
            style: { width: '100%', flexDirection: 'row', gap: 6 },
            children: [slotButtons[0], slotButtons[1], slotButtons[2]],
          }),
          new xb.UIPanel({
            style: { width: '100%', flexDirection: 'row', gap: 6 },
            children: [slotButtons[3], slotButtons[4]],
          }),
        ],
      }),
      new xb.UIPanel({
        style: {
          width: '100%',
          height: 1,
          backgroundColor: 'rgba(216,180,106,0.22)',
        },
      }),
      new xb.UIPanel({
        style: { flexDirection: 'column', gap: 2 },
        children: [exhibitTitle, exhibitSubtitle],
      }),
      new xb.UIPanel({
        style: { width: '100%', flexDirection: 'row', gap: 8 },
        children: [statDim.panel, statRatio.panel],
      }),
      new xb.UIPanel({
        style: { width: '100%', flexDirection: 'row', gap: 8 },
        children: [statEra.panel, statMat.panel],
      }),
      exhibitDesc,
      compareBanner,
    ],
  });

  // --- RIGHT CARD: INSPECTOR & SCALE COMPARISON ---
  const scaleValueText = new xb.UIText({
    text: '1.0×',
    style: { fontSize: 16, fontWeight: 'bold', color: BRASS },
  });
  const scaleSlider = new xb.UISlider({
    ariaLabel: 'Exhibit scale',
    min: 0.45,
    max: 2.0,
    step: 0.05,
    value: 1.0,
    style: { width: '100%', height: 36 },
    onInput: (value) => callbacks.onScaleChange(value),
  });

  const autoRotateRow = toggleRow('Turntable Spin', true, callbacks.onToggleAutoRotate);
  const compareRow = toggleRow('Compare Side-by-Side', false, callbacks.onToggleCompare);
  const trueScaleRow = toggleRow('True Relative Scale', true, callbacks.onToggleTrueScale);
  const blueprintRow = toggleRow('Blueprint Wireframe', false, callbacks.onToggleBlueprint);
  const detailRow = toggleRow('1.75m Scale Figure', true, callbacks.onToggleDetails);

  const compareDropdown = new xb.UIDropdown({
    ariaLabel: 'Compare exhibit',
    placeholder: 'Select exhibit',
    options: EXHIBITS.map((ex) => ({
      value: ex.id,
      label: `${ex.shortName} (${ex.wing === 'landmarks' ? 'Arch.' : 'Planet'})`,
    })),
    value: 'pyramid',
    style: { width: '100%' },
    onChange: (value) => callbacks.onSelectCompare(value as ExhibitId),
  });

  const compareOptionsPanel = new xb.UIPanel({
    style: {
      width: '100%',
      flexDirection: 'column',
      gap: 8,
      padding: 10,
      borderRadius: 12,
      backgroundColor: PANEL_BG,
      borderWidth: 1,
      borderColor: 'rgba(216,180,106,0.2)',
    },
    children: [
      new xb.UIText({
        text: 'COMPARE WITH',
        style: { fontSize: 12, fontWeight: 'bold', color: BRASS },
      }),
      compareDropdown,
      trueScaleRow.row,
    ],
  });

  const lightGalleryBtn = new xb.UIButton({
    label: 'Gallery',
    style: { flexGrow: 1, fontSize: 14, paddingLeft: 6, paddingRight: 6 },
    onClick: () => callbacks.onSelectLighting('gallery'),
  });
  const lightDramaticBtn = new xb.UIButton({
    label: 'Spot',
    style: { flexGrow: 1, fontSize: 14, paddingLeft: 6, paddingRight: 6 },
    onClick: () => callbacks.onSelectLighting('dramatic'),
  });
  const lightOrbitBtn = new xb.UIButton({
    label: 'Orbit',
    style: { flexGrow: 1, fontSize: 14, paddingLeft: 6, paddingRight: 6 },
    onClick: () => callbacks.onSelectLighting('orbit'),
  });

  const resetBtn = new xb.UIButton({
    label: 'Reset View & Pose',
    icon: 'restart_alt',
    style: { width: '100%', fontSize: 15 },
    onClick: () => callbacks.onResetPose(),
  });

  const inspectorCard = new xb.UICard({
    size: { width: 0.44, height: 'auto' },
    manipulation: true,
    edge: true,
    style: {
      flexDirection: 'column',
      gap: 11,
      padding: 20,
      borderWidth: 1,
      borderColor: BRASS_BORDER,
    },
    children: [
      new xb.UIText({
        text: 'INSPECTOR',
        style: { fontSize: 13, fontWeight: 'bold', color: BRASS },
      }),
      new xb.UIPanel({
        style: {
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        },
        children: [
          new xb.UIText({
            text: 'Display Scale',
            style: { fontSize: 16, color: TEXT_MAIN },
          }),
          scaleValueText,
        ],
      }),
      scaleSlider,
      autoRotateRow.row,
      blueprintRow.row,
      detailRow.row,
      new xb.UIPanel({
        style: {
          width: '100%',
          height: 1,
          backgroundColor: 'rgba(216,180,106,0.22)',
        },
      }),
      compareRow.row,
      compareOptionsPanel,
      new xb.UIText({
        text: 'GALLERY LIGHTING',
        style: { fontSize: 12, fontWeight: 'bold', color: BRASS },
      }),
      new xb.UIPanel({
        style: { width: '100%', flexDirection: 'row', gap: 6 },
        children: [lightGalleryBtn, lightDramaticBtn, lightOrbitBtn],
      }),
      resetBtn,
      new xb.UIText({
        text: 'Drag model to spin · Pinch edges to move cards',
        style: { fontSize: 12, color: TEXT_MUTED, textAlign: 'center' },
      }),
    ],
  });

  // --- FRONT PLINTH STANCHION PLAQUE ---
  const plaqueTitle = new xb.UIText({
    text: 'Eiffel Tower · 1 : 532',
    style: { fontSize: 18, fontWeight: 'bold', color: TEXT_MAIN, textAlign: 'center' },
  });
  const plaqueSub = new xb.UIText({
    text: '330 m real height',
    style: { fontSize: 13, color: BRASS, textAlign: 'center' },
  });
  const plaqueCard = new xb.UICard({
    size: { width: 0.48, height: 'auto' },
    style: {
      flexDirection: 'column',
      gap: 2,
      paddingLeft: 16,
      paddingRight: 16,
      paddingTop: 10,
      paddingBottom: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: BRASS_BORDER,
      backgroundColor: 'rgba(17, 20, 27, 0.92)',
    },
    children: [plaqueTitle, plaqueSub],
  });

  const styleTabButton = (btn: xb.UIButton, active: boolean): void => {
    btn.style.backgroundColor = active ? BRASS : 'rgba(38, 43, 55, 0.92)';
    btn.style.color = active ? '#14161c' : TEXT_MAIN;
    btn.style.borderColor = active ? BRASS : 'rgba(255,255,255,0.1)';
  };

  const sync = (state: MuseumUIState): void => {
    styleTabButton(landmarksBtn, state.wing === 'landmarks');
    styleTabButton(planetsBtn, state.wing === 'planets');

    const wingList = getExhibitsByWing(state.wing);
    wingList.forEach((spec, idx) => {
      slotIds[idx] = spec.id;
      const btn = slotButtons[idx];
      btn.label = spec.shortName;
      styleTabButton(btn, spec.id === state.primaryId);
    });

    const primary = EXHIBIT_MAP[state.primaryId];
    exhibitTitle.text = primary.name;
    exhibitSubtitle.text = primary.subtitle;
    statDim.valueText.text = primary.dimensionLabel;
    statRatio.valueText.text = state.primaryScaleRatio;
    statEra.valueText.text = primary.eraLabel;
    statMat.valueText.text = primary.materialLabel;
    exhibitDesc.text = primary.description;

    scaleValueText.text = `${state.scaleMultiplier.toFixed(2)}×`;
    scaleSlider.value = state.scaleMultiplier;
    autoRotateRow.toggle.checked = state.autoRotate;
    compareRow.toggle.checked = state.compareMode;
    trueScaleRow.toggle.checked = state.trueScale;
    blueprintRow.toggle.checked = state.blueprintMode;
    detailRow.toggle.checked = state.showDetails;

    detailRow.labelText.text =
      primary.wing === 'landmarks' ? '1.75m Scale Figure' : 'Clouds / Rings / Axis';

    compareDropdown.value = state.secondaryId;
    compareOptionsPanel.visible = state.compareMode;
    compareBanner.visible = state.compareMode;
    if (state.compareMode) {
      compareBannerText.text = state.comparisonNote;
      const secondary = EXHIBIT_MAP[state.secondaryId];
      plaqueTitle.text = `${primary.shortName} vs ${secondary.shortName}`;
      plaqueSub.text = state.trueScale
        ? `True Scale · ${state.primaryScaleRatio}`
        : `Uniform Fit · ${primary.dimensionLabel} / ${secondary.dimensionLabel}`;
    } else {
      plaqueTitle.text = `${primary.name}`;
      plaqueSub.text = `${primary.dimensionLabel}  ·  Scale ${state.primaryScaleRatio}`;
    }

    styleTabButton(lightGalleryBtn, state.lighting === 'gallery');
    styleTabButton(lightDramaticBtn, state.lighting === 'dramatic');
    styleTabButton(lightOrbitBtn, state.lighting === 'orbit');
  };

  return {
    curatorCard,
    inspectorCard,
    plaqueCard,
    sync,
  };
}
