import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as xb from 'xrblocks';
import { EXHIBIT_MAP, formatScaleRatio, getExhibitsByWing } from './catalog';
import {
  buildColosseum,
  buildEiffelTower,
  buildGreatPyramid,
  buildHumanScaleFigure,
  buildParthenon,
  buildTajMahal,
} from './landmarks';
import { createMuseumStage, type MuseumStage } from './museumStage';
import { createMuseumUI, type MuseumUI } from './museumUI';
import {
  buildEarth,
  buildJupiter,
  buildMars,
  buildMoon,
  buildSaturn,
} from './planets';
import type { ExhibitBuildResult, ExhibitId, LightingPreset, WingId } from './types';

function createExhibitById(id: ExhibitId): ExhibitBuildResult {
  switch (id) {
    case 'eiffel':
      return buildEiffelTower();
    case 'pyramid':
      return buildGreatPyramid();
    case 'parthenon':
      return buildParthenon();
    case 'taj':
      return buildTajMahal();
    case 'colosseum':
      return buildColosseum();
    case 'earth':
      return buildEarth();
    case 'mars':
      return buildMars();
    case 'saturn':
      return buildSaturn();
    case 'jupiter':
      return buildJupiter();
    case 'moon':
      return buildMoon();
  }
}

export class MuseumApp extends xb.Script {
  private stage?: MuseumStage;
  private ui?: MuseumUI;
  private pmremEnvTarget?: THREE.WebGLRenderTarget;

  private primarySlot = new THREE.Group();
  private secondarySlot = new THREE.Group();
  private primarySpin = new THREE.Group();
  private secondarySpin = new THREE.Group();

  private primaryExhibit?: ExhibitBuildResult;
  private secondaryExhibit?: ExhibitBuildResult;
  private primaryHumanFig?: THREE.Group;

  private blueprintMat = new THREE.MeshBasicMaterial({
    color: 0x6cd3ff,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
  });
  private blueprintRingMat = new THREE.MeshBasicMaterial({
    color: 0xe6c77c,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });
  private originalMaterials = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>();

  // Museum interactive state
  private wing: WingId = 'landmarks';
  private primaryId: ExhibitId = 'eiffel';
  private secondaryId: ExhibitId = 'pyramid';
  private scaleMultiplier = 1.0;
  private autoRotate = true;
  private compareMode = false;
  private trueScale = true;
  private blueprintMode = false;
  private showDetails = true;
  private lighting: LightingPreset = 'gallery';

  // Smooth damped animation targets
  private primaryTargetScale = 0.2;
  private secondaryTargetScale = 0.2;
  private primaryCurrentScale = 0.2;
  private secondaryCurrentScale = 0.2;
  private primaryTargetX = 0;
  private secondaryTargetX = 0.42;
  private primaryCurrentX = 0;
  private secondaryCurrentX = 0.42;
  private primaryDisplaySize = 0.62;
  private secondaryDisplaySize = 0.44;
  private primaryShadowTarget = 1;
  private secondaryShadowTarget = 1;

  private elapsed = 0;
  private keyboardHandler?: (e: KeyboardEvent) => void;

  init(): void {
    // Generate zero-dependency procedural studio environment reflections for PBR metals/marble/oceans
    this.setupEnvironmentReflections();

    // Build and position the gallery pedestal stage comfortably in front of the viewer
    this.stage = createMuseumStage();
    const galleryY = Math.max(0.76, xb.user.height - 0.62);
    const galleryZ = -Math.max(1.35, xb.user.objectDistance * 1.15);
    this.stage.root.position.set(0, galleryY, galleryZ);
    this.add(this.stage.root);

    // Mount interactive spinning exhibit slots onto the dual stage pads
    this.primarySlot.name = 'Primary Exhibit Slot';
    this.secondarySlot.name = 'Secondary Exhibit Slot';
    this.primarySlot.add(this.primarySpin);
    this.secondarySlot.add(this.secondarySpin);

    // Enable direct XR / mouse rotation right on the exhibit pedestals
    this.primarySlot.xb = {
      manipulation: {
        actions: {
          translate: false,
          rotate: { axis: 'y', space: 'world', sensitivity: 1.2 },
          scale: false,
        },
      },
    };
    this.secondarySlot.xb = {
      manipulation: {
        actions: {
          translate: false,
          rotate: { axis: 'y', space: 'world', sensitivity: 1.2 },
          scale: false,
        },
      },
    };

    this.stage.primaryPad.add(this.primarySlot);
    this.stage.secondaryPad.add(this.secondarySlot);

    // Build XR Blocks spatial UI cards angled ergonomically beside the plinth
    this.ui = createMuseumUI({
      onSelectWing: (wing) => this.selectWing(wing),
      onSelectExhibit: (id) => this.selectPrimaryExhibit(id),
      onSelectCompare: (id) => this.selectSecondaryExhibit(id),
      onScaleChange: (value) => {
        this.scaleMultiplier = value;
        this.recomputeLayout();
        this.syncUI();
      },
      onToggleAutoRotate: (checked) => {
        this.autoRotate = checked;
        this.syncUI();
      },
      onToggleCompare: (checked) => {
        this.compareMode = checked;
        this.loadSecondaryExhibit(this.secondaryId);
        this.recomputeLayout();
        this.syncUI();
      },
      onToggleTrueScale: (checked) => {
        this.trueScale = checked;
        this.recomputeLayout();
        this.syncUI();
      },
      onToggleBlueprint: (checked) => {
        this.blueprintMode = checked;
        this.applyBlueprintToExhibit(this.primaryExhibit);
        this.applyBlueprintToExhibit(this.secondaryExhibit);
        this.syncUI();
      },
      onToggleDetails: (checked) => {
        this.showDetails = checked;
        this.updateDetailLayers();
        this.syncUI();
      },
      onSelectLighting: (preset) => {
        this.lighting = preset;
        this.stage?.setLighting(preset);
        this.syncUI();
      },
      onResetPose: () => this.resetPose(),
    });

    // Place left curator card, right inspector card, and front plinth stanchion plaque
    this.ui.curatorCard.position.set(-0.98, galleryY + 0.42, galleryZ + 0.24);
    this.ui.curatorCard.rotation.y = 0.44;
    this.add(this.ui.curatorCard);

    this.ui.inspectorCard.position.set(0.95, galleryY + 0.40, galleryZ + 0.24);
    this.ui.inspectorCard.rotation.y = -0.44;
    this.add(this.ui.inspectorCard);

    this.ui.plaqueCard.position.set(0, galleryY - 0.14, galleryZ + 0.88);
    this.ui.plaqueCard.rotation.x = -0.42;
    this.add(this.ui.plaqueCard);

    // Load initial hero exhibit
    this.loadPrimaryExhibit(this.primaryId);
    this.stage.setLighting(this.lighting);
    this.recomputeLayout(true);
    this.syncUI();

    // Desktop keyboard parity: 1-5 select exhibits, Tab switches wing, R resets, C toggles compare, B toggles blueprint
    this.keyboardHandler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key >= '1' && e.key <= '5') {
        const list = getExhibitsByWing(this.wing);
        const spec = list[parseInt(e.key, 10) - 1];
        if (spec) this.selectPrimaryExhibit(spec.id);
      } else if (e.key === 'r' || e.key === 'R') {
        this.resetPose();
      } else if (e.key === 'c' || e.key === 'C') {
        this.compareMode = !this.compareMode;
        if (this.compareMode) this.loadSecondaryExhibit(this.secondaryId);
        this.recomputeLayout();
        this.syncUI();
      } else if (e.key === 'b' || e.key === 'B') {
        this.blueprintMode = !this.blueprintMode;
        this.applyBlueprintToExhibit(this.primaryExhibit);
        this.applyBlueprintToExhibit(this.secondaryExhibit);
        this.syncUI();
      } else if (e.key === ' ') {
        this.autoRotate = !this.autoRotate;
        this.syncUI();
      }
    };
    window.addEventListener('keydown', this.keyboardHandler);
  }

  private setupEnvironmentReflections(): void {
    const renderer = xb.core.renderer;
    if (renderer instanceof THREE.WebGLRenderer) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      this.pmremEnvTarget = pmrem.fromScene(roomEnv, 0.04);
      xb.core.scene.environment = this.pmremEnvTarget.texture;
      roomEnv.dispose();
      pmrem.dispose();
    }
  }

  private selectWing(wing: WingId): void {
    if (this.wing === wing) return;
    this.wing = wing;
    const list = getExhibitsByWing(wing);
    this.primaryId = list[0].id;
    this.secondaryId = list[1].id;
    this.loadPrimaryExhibit(this.primaryId);
    if (this.compareMode) {
      this.loadSecondaryExhibit(this.secondaryId);
    }
    this.recomputeLayout();
    this.syncUI();
  }

  private selectPrimaryExhibit(id: ExhibitId): void {
    if (this.primaryId === id) return;
    const spec = EXHIBIT_MAP[id];
    this.wing = spec.wing;
    this.primaryId = id;
    if (this.compareMode && this.secondaryId === id) {
      const alt = getExhibitsByWing(this.wing).find((e) => e.id !== id);
      if (alt) {
        this.secondaryId = alt.id;
        this.loadSecondaryExhibit(this.secondaryId);
      }
    }
    this.loadPrimaryExhibit(id);
    this.recomputeLayout();
    this.syncUI();
  }

  private selectSecondaryExhibit(id: ExhibitId): void {
    this.secondaryId = id;
    if (this.compareMode) {
      this.loadSecondaryExhibit(id);
    }
    this.recomputeLayout();
    this.syncUI();
  }

  private loadPrimaryExhibit(id: ExhibitId): void {
    if (this.primaryExhibit) {
      this.primarySpin.remove(this.primaryExhibit.root);
      this.primaryExhibit.dispose();
      this.primaryExhibit = undefined;
    }
    if (this.primaryHumanFig) {
      this.primarySpin.remove(this.primaryHumanFig);
      this.primaryHumanFig = undefined;
    }

    const built = createExhibitById(id);
    this.primaryExhibit = built;
    this.primarySpin.add(built.root);
    this.primarySpin.rotation.set(0, 0, 0);
    this.primarySlot.rotation.set(0, 0, 0);

    // Attach 1.75 m human scale mannequin alongside architectural landmarks
    if (EXHIBIT_MAP[id].wing === 'landmarks') {
      this.primaryHumanFig = buildHumanScaleFigure();
      const offsetX = Math.max(0.45, built.footprintRadiusLocal * 0.92);
      this.primaryHumanFig.position.set(offsetX, 0, 0.25);
      this.primarySpin.add(this.primaryHumanFig);
    }

    this.applyBlueprintToExhibit(this.primaryExhibit);
    this.updateDetailLayers();

    // Gentle scale-in pop on switch
    this.primaryCurrentScale *= 0.65;
  }

  private loadSecondaryExhibit(id: ExhibitId): void {
    if (this.secondaryExhibit) {
      this.secondarySpin.remove(this.secondaryExhibit.root);
      this.secondaryExhibit.dispose();
      this.secondaryExhibit = undefined;
    }
    if (!this.compareMode) return;

    const built = createExhibitById(id);
    this.secondaryExhibit = built;
    this.secondarySpin.add(built.root);
    this.secondarySpin.rotation.set(0, 0, 0);
    this.secondarySlot.rotation.set(0, 0, 0);

    this.applyBlueprintToExhibit(this.secondaryExhibit);
    this.updateDetailLayers();
    this.secondaryCurrentScale *= 0.65;
  }

  private applyBlueprintToExhibit(exhibit?: ExhibitBuildResult): void {
    if (!exhibit) return;
    exhibit.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (!this.originalMaterials.has(mesh)) {
          this.originalMaterials.set(mesh, mesh.material);
        }
        if (this.blueprintMode) {
          mesh.material =
            mesh.name === 'Atmosphere' ? this.blueprintRingMat : this.blueprintMat;
        } else {
          const orig = this.originalMaterials.get(mesh);
          if (orig) mesh.material = orig;
        }
      }
    });
  }

  private updateDetailLayers(): void {
    if (this.primaryHumanFig) {
      this.primaryHumanFig.visible = this.showDetails;
    }
    this.primaryExhibit?.setDetailVisible?.(this.showDetails);
    this.secondaryExhibit?.setDetailVisible?.(this.showDetails);
  }

  private computeDisplaySizes(): { pDisp: number; sDisp: number; clampedNote: string } {
    const pSpec = EXHIBIT_MAP[this.primaryId];
    const sSpec = EXHIBIT_MAP[this.secondaryId];

    if (!this.compareMode) {
      return {
        pDisp: pSpec.baseDisplaySize * this.scaleMultiplier,
        sDisp: 0,
        clampedNote: '',
      };
    }

    const crossWing = pSpec.wing !== sSpec.wing;
    if (!this.trueScale || crossWing) {
      const pDisp = Math.min(0.46, pSpec.baseDisplaySize * 0.78) * this.scaleMultiplier;
      const sDisp = Math.min(0.46, sSpec.baseDisplaySize * 0.78) * this.scaleMultiplier;
      return {
        pDisp,
        sDisp,
        clampedNote: crossWing
          ? `Cross-wing preview (normalized fit): ${pSpec.dimensionLabel} vs ${sSpec.dimensionLabel}.`
          : `Uniform fit active: ${pSpec.shortName} (${pSpec.dimensionLabel}) vs ${sSpec.shortName} (${sSpec.dimensionLabel}).`,
      };
    }

    // Exact proportional comparison within the same wing!
    const maxReal = Math.max(pSpec.realSizeMeters, sSpec.realSizeMeters);
    const maxStageHeight =
      pSpec.wing === 'planets' ? 0.50 * this.scaleMultiplier : 0.58 * this.scaleMultiplier;

    let pDisp = (pSpec.realSizeMeters / maxReal) * maxStageHeight;
    let sDisp = (sSpec.realSizeMeters / maxReal) * maxStageHeight;

    // Keep wide footprints (Parthenon, Pyramid, Saturn rings) comfortably on the pedestal
    const pFoot = (pDisp / (this.primaryExhibit?.coreSizeLocal ?? 1)) * (this.primaryExhibit?.footprintRadiusLocal ?? 0.5);
    const sFoot = (sDisp / (this.secondaryExhibit?.coreSizeLocal ?? 1)) * (this.secondaryExhibit?.footprintRadiusLocal ?? 0.5);
    const maxFoot = Math.max(pFoot, sFoot);
    if (maxFoot > 0.36 * this.scaleMultiplier) {
      const fit = (0.36 * this.scaleMultiplier) / maxFoot;
      pDisp *= fit;
      sDisp *= fit;
    }

    const ratio =
      pSpec.realSizeMeters >= sSpec.realSizeMeters
        ? `${pSpec.shortName} is ${(pSpec.realSizeMeters / sSpec.realSizeMeters).toFixed(1)}× larger than ${sSpec.shortName}`
        : `${sSpec.shortName} is ${(sSpec.realSizeMeters / pSpec.realSizeMeters).toFixed(1)}× larger than ${pSpec.shortName}`;

    // Small visual floor only if tiny dot would vanish completely
    let floorApplied = false;
    const minVisual = 0.022;
    if (pDisp < minVisual) {
      pDisp = minVisual;
      floorApplied = true;
    }
    if (sDisp < minVisual) {
      sDisp = minVisual;
      floorApplied = true;
    }

    return {
      pDisp,
      sDisp,
      clampedNote: floorApplied
        ? `True ratio ${ratio} (smallest model held at min visibility).`
        : `Exact true scale: ${ratio}.`,
    };
  }

  private recomputeLayout(immediate = false): void {
    if (!this.stage || !this.primaryExhibit) return;

    const { pDisp, sDisp } = this.computeDisplaySizes();
    this.primaryDisplaySize = pDisp;
    this.secondaryDisplaySize = sDisp;

    this.primaryTargetScale = pDisp / this.primaryExhibit.coreSizeLocal;
    this.primaryShadowTarget = Math.max(
      0.32,
      this.primaryExhibit.footprintRadiusLocal * this.primaryTargetScale * 2.2,
    );

    if (this.compareMode && this.secondaryExhibit) {
      this.secondaryTargetScale = sDisp / this.secondaryExhibit.coreSizeLocal;
      this.secondaryShadowTarget = Math.max(
        0.24,
        this.secondaryExhibit.footprintRadiusLocal * this.secondaryTargetScale * 2.2,
      );
      this.primaryTargetX = -0.36;
      this.secondaryTargetX = 0.36;
      this.stage.secondaryPad.visible = true;
    } else {
      this.primaryTargetX = 0;
      this.secondaryTargetX = 0.38;
      this.stage.secondaryPad.visible = false;
    }

    // Position the subtle brass height-gauge bar beside architectural landmarks
    const pSpec = EXHIBIT_MAP[this.primaryId];
    if (pSpec.wing === 'landmarks' && !this.compareMode) {
      const gaugeX =
        Math.max(0.28, this.primaryExhibit.footprintRadiusLocal * this.primaryTargetScale + 0.12);
      this.stage.setHeightGauge(true, pDisp, Math.min(0.72, gaugeX));
    } else {
      this.stage.setHeightGauge(false, pDisp, 0.45);
    }

    if (immediate) {
      this.primaryCurrentScale = this.primaryTargetScale;
      this.secondaryCurrentScale = this.secondaryTargetScale;
      this.primaryCurrentX = this.primaryTargetX;
      this.secondaryCurrentX = this.secondaryTargetX;
      this.applyTransforms();
    }
  }

  private applyTransforms(): void {
    if (!this.stage) return;

    // Planets hover subtly above their brass cradle ring
    const pIsPlanet = EXHIBIT_MAP[this.primaryId].wing === 'planets';
    const pLift = pIsPlanet ? 0.085 + Math.sin(this.elapsed * 1.1) * 0.012 : 0;
    this.stage.primaryPad.position.set(this.primaryCurrentX, 0, 0);
    this.primarySlot.position.y = pLift;
    this.primarySlot.scale.setScalar(this.primaryCurrentScale);
    this.stage.primaryShadow.scale.setScalar(this.primaryShadowTarget);

    if (this.compareMode && this.secondaryExhibit) {
      const sIsPlanet = EXHIBIT_MAP[this.secondaryId].wing === 'planets';
      const sLift = sIsPlanet ? 0.085 + Math.sin(this.elapsed * 1.1 + 1.4) * 0.012 : 0;
      this.stage.secondaryPad.position.set(this.secondaryCurrentX, 0, 0);
      this.secondarySlot.position.y = sLift;
      this.secondarySlot.scale.setScalar(this.secondaryCurrentScale);
      this.stage.secondaryShadow.scale.setScalar(this.secondaryShadowTarget);
    }
  }

  private syncUI(): void {
    if (!this.ui) return;
    const pSpec = EXHIBIT_MAP[this.primaryId];
    const sSpec = EXHIBIT_MAP[this.secondaryId];
    const { pDisp, sDisp, clampedNote } = this.computeDisplaySizes();

    this.ui.sync({
      wing: this.wing,
      primaryId: this.primaryId,
      secondaryId: this.secondaryId,
      scaleMultiplier: this.scaleMultiplier,
      autoRotate: this.autoRotate,
      compareMode: this.compareMode,
      trueScale: this.trueScale,
      blueprintMode: this.blueprintMode,
      showDetails: this.showDetails,
      lighting: this.lighting,
      primaryScaleRatio: formatScaleRatio(pSpec.realSizeMeters, pDisp),
      secondaryScaleRatio: formatScaleRatio(sSpec.realSizeMeters, Math.max(sDisp, 0.001)),
      comparisonNote: clampedNote,
    });
  }

  private resetPose(): void {
    this.scaleMultiplier = 1.0;
    this.primarySlot.rotation.set(0, 0, 0);
    this.secondarySlot.rotation.set(0, 0, 0);
    this.primarySpin.rotation.set(0, 0, 0);
    this.secondarySpin.rotation.set(0, 0, 0);
    const galleryY = Math.max(0.76, xb.user.height - 0.62);
    const galleryZ = -Math.max(1.35, xb.user.objectDistance * 1.15);
    this.ui?.curatorCard.position.set(-0.98, galleryY + 0.42, galleryZ + 0.24);
    this.ui?.curatorCard.rotation.set(0, 0.44, 0);
    this.ui?.inspectorCard.position.set(0.95, galleryY + 0.40, galleryZ + 0.24);
    this.ui?.inspectorCard.rotation.set(0, -0.44, 0);
    this.recomputeLayout();
    this.syncUI();
  }

  update(): void {
    const dt = Math.min(0.05, Math.max(0.001, xb.getDeltaTime()));
    this.elapsed += dt;

    // Frame-rate independent exponential damping for smooth scale & comparison glides
    this.primaryCurrentScale = THREE.MathUtils.damp(
      this.primaryCurrentScale,
      this.primaryTargetScale,
      9,
      dt,
    );
    this.secondaryCurrentScale = THREE.MathUtils.damp(
      this.secondaryCurrentScale,
      this.secondaryTargetScale,
      9,
      dt,
    );
    this.primaryCurrentX = THREE.MathUtils.damp(
      this.primaryCurrentX,
      this.primaryTargetX,
      8,
      dt,
    );
    this.secondaryCurrentX = THREE.MathUtils.damp(
      this.secondaryCurrentX,
      this.secondaryTargetX,
      8,
      dt,
    );

    if (this.autoRotate) {
      this.primarySpin.rotation.y += dt * EXHIBIT_MAP[this.primaryId].spinRate;
      if (this.compareMode) {
        this.secondarySpin.rotation.y += dt * EXHIBIT_MAP[this.secondaryId].spinRate;
      }
    }

    this.primaryExhibit?.update?.(dt, this.elapsed);
    if (this.compareMode) {
      this.secondaryExhibit?.update?.(dt, this.elapsed);
    }

    if (this.stage?.starfield.visible) {
      this.stage.starfield.rotation.y += dt * 0.015;
    }

    this.applyTransforms();
  }

  dispose(): void {
    if (this.keyboardHandler) {
      window.removeEventListener('keydown', this.keyboardHandler);
    }
    this.primaryExhibit?.dispose();
    this.secondaryExhibit?.dispose();
    this.stage?.dispose();
    this.blueprintMat.dispose();
    this.blueprintRingMat.dispose();
    this.pmremEnvTarget?.dispose();
    if (xb.core.scene.environment === this.pmremEnvTarget?.texture) {
      xb.core.scene.environment = null;
    }
  }
}
