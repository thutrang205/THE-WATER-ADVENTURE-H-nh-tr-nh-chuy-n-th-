import React, { useEffect, useRef, useState } from 'react';
import {
  AppState,
  DEFAULT_STATE,
  MISSIONS,
  MascotMood,
  PAIR_DATA,
  PHENOMENA_DATA,
  QUIZ_DATA,
  SFX,
  STEP_LABELS,
  STORAGE_KEY,
  ScreenId,
  WorksheetData,
  getContextualHints,
  loadAppState,
  saveAppState,
  speakGuidance,
} from './data/curriculum';
import { ThreeRuntime, createThreeRuntime } from './three/engine';
import {
  LabController,
  LabEvent,
  LabTelemetry,
  mountLab1Scene,
  mountLab2Scene,
  mountLab3Scene,
  mountLab4Scene,
} from './three/labScenes';
import {
  WorldController,
  mountFinalScene,
  mountGuideScene,
  mountMapScene,
  mountPortalScene,
} from './three/worldScenes';

const GUIDE_STEPS = [
  {
    num: 1,
    title: 'Quan sát',
    desc: 'Xoay khung cảnh 3D và quan sát hiện tượng xảy ra với nước.',
    color: 'bg-orange-500',
  },
  {
    num: 2,
    title: 'Dự đoán',
    desc: 'Chọn dự đoán của cậu trước khi làm thí nghiệm 3D.',
    color: 'bg-emerald-500',
  },
  {
    num: 3,
    title: 'Thử nghiệm',
    desc: 'Kéo thả và điều chỉnh vật thể 3D theo chỉ dẫn của tớ.',
    color: 'bg-sky-500',
  },
  {
    num: 4,
    title: 'Khám phá kết quả',
    desc: 'Giải thích, tự rút ra kết luận và nhận mảnh ghép bản đồ!',
    color: 'bg-violet-500',
  },
];

function formatClock(sec = 0): string {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function getStepMascotLine(
  id: 1 | 2 | 3 | 4,
  step: number,
  actionDone: boolean,
  observeDone: boolean,
  obsSolved: boolean,
  conclusionSolved: boolean,
  appSolved: boolean
): string {
  const m = MISSIONS[id];
  if (step === 0) return m.storyPrompt;
  if (step === 1) return m.predictionQuestion;
  if (step === 2) return m.guideActionSay;
  if (step === 3) {
    return actionDone
      ? 'Tuyệt quá! Cậu đã thực hiện đúng thao tác rồi — cùng quan sát thí nghiệm nhé!'
      : m.guideActionSay;
  }
  if (step === 4) {
    return observeDone
      ? 'Cậu quan sát kỹ quá! Giờ mình cùng giải thích hiện tượng ở bảng bên phải nhé!'
      : m.observeSay;
  }
  if (step === 5) {
    return obsSolved ? m.obsQuestion.successSay : m.obsQuestion.q;
  }
  if (step === 6) {
    return conclusionSolved ? m.conclusionSay : 'Giờ cậu thử tự chọn câu kết luận khoa học đúng nhất nhé!';
  }
  return appSolved ? m.appChallenge.explain : m.appChallenge.q;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [guideStepIdx, setGuideStepIdx] = useState(0);
  const [telemetry, setTelemetry] = useState<LabTelemetry>({});
  const [toast, setToast] = useState<string>('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [hintLevel, setHintLevel] = useState(1);
  const [resetOpen, setResetOpen] = useState(false);
  const [pendingExitScreen, setPendingExitScreen] = useState<ScreenId | null>(null);
  const [guideModalOpen, setGuideModalOpen] = useState(false);

  // Per-mission ephemeral feedback & progressive 3-level attempt counters
  const [actionFeedback, setActionFeedback] = useState<Record<number, string>>({});
  const [obsFeedback, setObsFeedback] = useState<Record<number, string>>({});
  const [conclusionFeedback, setConclusionFeedback] = useState<Record<number, string>>({});
  const [appFeedback, setAppFeedback] = useState<Record<number, string>>({});
  const [obsAttempts, setObsAttempts] = useState<Record<number, number>>({});
  const [appAttempts, setAppAttempts] = useState<Record<number, number>>({});

  const [mascotSay, setMascotSay] = useState<string>(
    'Chào cậu! Tớ là Giọt Nước. Hôm nay chúng mình cùng khám phá những bí mật thú vị nhé!'
  );
  const [mascotMsgKey, setMascotMsgKey] = useState(0);
  const [mascotMood, setMascotMood] = useState<MascotMood>('happy');

  // Final Challenge Pairing State
  const [selectedLeftPair, setSelectedLeftPair] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]);
  const [pairFeedback, setPairFeedback] = useState('');

  // Three.js Refs & Floating Bubble Ref (updated directly at 60fps with zero React re-renders)
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const bubbleHostRef = useRef<HTMLDivElement | null>(null);
  const runtimeRef = useRef<ThreeRuntime | null>(null);
  const activeCtrlRef = useRef<WorldController | LabController | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const setBubbleText = (text: string) => {
    setMascotSay(text);
    setMascotMsgKey((k) => k + 1);
  };

  const activeMissionId = (
    state.currentScreen.startsWith('mission-')
      ? Number(state.currentScreen.replace('mission-', ''))
      : 0
  ) as 0 | 1 | 2 | 3 | 4;

  const isSimRunning = Boolean(
    telemetry.m1Running || telemetry.m2Running || telemetry.m4Running
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3200);
  };

  const updateState = (updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const next = updater(prev);
      saveAppState(next);
      return next;
    });
  };

  // Initialize Three.js WebGL Runtime once inside the 60% Left Stage
  useEffect(() => {
    if (!canvasHostRef.current) return;
    const rt = createThreeRuntime(canvasHostRef.current);
    runtimeRef.current = rt;

    rt.setMascotScreenCallback((pos) => {
      const el = bubbleHostRef.current;
      if (!el) return;
      if (!pos.visible) {
        el.style.opacity = '0';
        return;
      }
      el.style.opacity = '1';
      // Clamp bubble nicely inside the 60% 3D viewport so it never clips or obscures center objects
      const clampedX = Math.max(18, Math.min(72, pos.xPct + 4));
      const clampedY = Math.max(18, Math.min(72, pos.yPct - 4));
      el.style.left = `${clampedX}%`;
      el.style.top = `${clampedY}%`;
    });

    return () => {
      rt.setMascotScreenCallback(null);
      activeCtrlRef.current?.dispose();
      activeCtrlRef.current = null;
      rt.dispose();
      runtimeRef.current = null;
    };
  }, []);

  // Stable event handler for 3D labs
  const handleLabEventRef = useRef<(id: 1 | 2 | 3 | 4, ev: LabEvent) => void>(() => {});
  handleLabEventRef.current = (id: 1 | 2 | 3 | 4, ev: LabEvent) => {
    const s = stateRef.current;
    if (ev.type === 'wrongAction') {
      SFX.tryAgain(s.soundOn);
      setMascotMood('sad');
      if (ev.message) {
        setBubbleText(ev.message);
        setActionFeedback((p) => ({ ...p, [id]: ev.message || '' }));
      }
      return;
    }

    if (ev.type === 'actionProgress') {
      SFX.splash(s.soundOn);
      setMascotMood('encouraging');
      if (ev.message) {
        setBubbleText(ev.message);
        setActionFeedback((p) => ({ ...p, [id]: ev.message || '' }));
      }
      return;
    }

    if (ev.type === 'actionComplete') {
      SFX.success(s.soundOn);
      setMascotMood('cheering');
      if (ev.message) {
        setBubbleText(ev.message);
        setActionFeedback((p) => ({ ...p, [id]: ev.message || '' }));
      }
      updateState((prev) => {
        const curStep = prev.missionStep[id] ?? 0;
        const nextStep = curStep <= 3 ? 4 : curStep;
        return {
          ...prev,
          actionDone: { ...prev.actionDone, [id]: true },
          missionStep: { ...prev.missionStep, [id]: nextStep },
        };
      });
      return;
    }

    if (ev.type === 'observeComplete') {
      SFX.success(s.soundOn);
      setMascotMood('cheering');
      if (ev.message) setBubbleText(ev.message);
      updateState((prev) => ({
        ...prev,
        observeDone: { ...prev.observeDone, [id]: true },
      }));
    }
  };

  // Mount / Swap 3D Scene when screen changes
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt) return;

    activeCtrlRef.current?.dispose();
    activeCtrlRef.current = null;
    setTelemetry({});

    const scr = state.currentScreen;
    if (scr === 'portal') {
      setMascotMood('happy');
      setBubbleText(
        'Chào cậu! Tớ là Giọt Nước. Hôm nay chúng mình cùng tìm lại 4 mảnh ghép bản đồ bí mật nhé!'
      );
      activeCtrlRef.current = mountPortalScene(rt, stateRef.current, (pid) => {
        SFX.click(stateRef.current.soundOn);
        const collected = stateRef.current.completedMissions.includes(pid);
        showToast(
          collected
            ? `✨ Cậu đã tìm thấy ${MISSIONS[pid as 1 | 2 | 3 | 4].pieceName}!`
            : `🧩 Mảnh ghép ${pid} đang chờ cậu ở Trạm ${pid}!`
        );
      });
    } else if (scr === 'guide') {
      setMascotMood('encouraging');
      setBubbleText(
        'Cậu bấm vào từng bệ 3D bên này để tớ nhảy tới giới thiệu 4 bước thám hiểm cho cậu nhé!'
      );
      activeCtrlRef.current = mountGuideScene(rt, (idx) => {
        SFX.click(stateRef.current.soundOn);
        setGuideStepIdx(idx);
        setBubbleText(`Bước ${idx + 1} – ${GUIDE_STEPS[idx].title}: ${GUIDE_STEPS[idx].desc}`);
      });
    } else if (scr === 'map') {
      setMascotMood('happy');
      setBubbleText('Cậu nhấp vào hòn đảo đang sáng trên bản đồ 3D để tớ nhảy tới nhé!');
      activeCtrlRef.current = mountMapScene(rt, stateRef.current, (islandId) => {
        const unlocked = islandId === 1 || stateRef.current.completedMissions.includes(islandId - 1);
        if (unlocked) {
          SFX.splash(stateRef.current.soundOn);
          setMascotMood('cheering');
          setBubbleText(`Tuyệt quá! Tớ nhảy sang ${MISSIONS[islandId].landName} rồi — cậu bấm mở Trạm ${islandId} bên phải nha!`);
        } else {
          SFX.tryAgain(stateRef.current.soundOn);
          setMascotMood('curious');
          setBubbleText(`Cây cầu sang Trạm ${islandId} chưa mở! Cậu hoàn thành Trạm ${islandId - 1} trước nha!`);
          showToast(`🔒 Cậu hoàn thành Trạm ${islandId - 1} để mở Trạm ${islandId} nhé!`);
        }
      });
    } else if (scr === 'mission-1') {
      const s = stateRef.current;
      const step = s.missionStep[1] || 0;
      setMascotMood(step === 2 || step === 3 ? 'encouraging' : 'curious');
      setBubbleText(
        getStepMascotLine(
          1,
          step,
          s.actionDone[1],
          s.observeDone[1],
          s.obsSolved[1],
          s.conclusionSolved[1],
          s.appSolved[1]
        )
      );
      const ctrl = mountLab1Scene(
        rt,
        (t) => setTelemetry(t),
        (ev) => handleLabEventRef.current(1, ev)
      );
      ctrl.setGuidedStep(step);
      activeCtrlRef.current = ctrl;
    } else if (scr === 'mission-2') {
      const s = stateRef.current;
      const step = s.missionStep[2] || 0;
      setMascotMood(step === 2 || step === 3 ? 'encouraging' : 'curious');
      setBubbleText(
        getStepMascotLine(
          2,
          step,
          s.actionDone[2],
          s.observeDone[2],
          s.obsSolved[2],
          s.conclusionSolved[2],
          s.appSolved[2]
        )
      );
      const ctrl = mountLab2Scene(
        rt,
        (t) => setTelemetry(t),
        (ev) => handleLabEventRef.current(2, ev)
      );
      ctrl.setGuidedStep(step);
      activeCtrlRef.current = ctrl;
    } else if (scr === 'mission-3') {
      const s = stateRef.current;
      const step = s.missionStep[3] || 0;
      setMascotMood(step === 2 || step === 3 ? 'encouraging' : 'curious');
      setBubbleText(
        getStepMascotLine(
          3,
          step,
          s.actionDone[3],
          s.observeDone[3],
          s.obsSolved[3],
          s.conclusionSolved[3],
          s.appSolved[3]
        )
      );
      const ctrl = mountLab3Scene(
        rt,
        (t) => setTelemetry(t),
        (ev) => handleLabEventRef.current(3, ev)
      );
      ctrl.setGuidedStep(step);
      activeCtrlRef.current = ctrl;
    } else if (scr === 'mission-4') {
      const s = stateRef.current;
      const step = s.missionStep[4] || 0;
      setMascotMood(step === 2 || step === 3 ? 'encouraging' : 'curious');
      setBubbleText(
        getStepMascotLine(
          4,
          step,
          s.actionDone[4],
          s.observeDone[4],
          s.obsSolved[4],
          s.conclusionSolved[4],
          s.appSolved[4]
        )
      );
      const ctrl = mountLab4Scene(
        rt,
        (t) => setTelemetry(t),
        (ev) => handleLabEventRef.current(4, ev)
      );
      ctrl.setGuidedStep(step);
      activeCtrlRef.current = ctrl;
    } else if (scr === 'final') {
      setMascotMood('encouraging');
      setBubbleText('Chúng mình đã có đủ 4 mảnh ghép rồi! Cậu ghép cặp và lắp bản đồ 3D bên phải nhé!');
      activeCtrlRef.current = mountFinalScene(rt, stateRef.current, false);
    } else if (scr === 'victory') {
      setMascotMood('cheering');
      setBubbleText('Hoan hô! Cậu giỏi quá, chúng mình đã giải mã trọn vẹn bí mật của nước rồi!');
      activeCtrlRef.current = mountFinalScene(rt, stateRef.current, true);
    } else if (scr === 'worksheet') {
      activeCtrlRef.current = mountPortalScene(rt, stateRef.current);
    }
  }, [state.currentScreen]);

  // Keep 3D mascot mood synced
  useEffect(() => {
    activeCtrlRef.current?.setMood(mascotMood);
  }, [mascotMood]);

  // Sync guided step (3D highlight beacon + mascot pointing) when step changes
  useEffect(() => {
    if (!activeMissionId) return;
    const ctrl = activeCtrlRef.current as LabController | null;
    const step = state.missionStep[activeMissionId] || 0;
    ctrl?.setGuidedStep?.(step);
  }, [activeMissionId, state.missionStep]);

  // Sync Final 3D map assembly live
  useEffect(() => {
    if (state.currentScreen === 'final' && activeCtrlRef.current && 'syncState' in activeCtrlRef.current) {
      (activeCtrlRef.current as WorldController).syncState?.(state);
    }
  }, [state.mapAssembled, state.currentScreen, state]);

  // Stop speech synthesis on screen change
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [state.currentScreen]);

  const performNavigate = (scr: ScreenId) => {
    SFX.click(state.soundOn);
    setPendingExitScreen(null);
    updateState((prev) => ({ ...prev, currentScreen: scr }));
  };

  const goScreen = (scr: ScreenId) => {
    if (scr === state.currentScreen) return;
    if (activeMissionId > 0 && isSimRunning) {
      SFX.click(state.soundOn);
      (activeCtrlRef.current as LabController | null)?.action?.('pause');
      setPendingExitScreen(scr);
      return;
    }
    performNavigate(scr);
  };

  const labAction = (name: string, payload?: unknown) => {
    SFX.click(state.soundOn);
    const ctrl = activeCtrlRef.current as LabController | null;
    ctrl?.action?.(name, payload);
  };

  const setMissionStep = (id: 1 | 2 | 3 | 4, step: number) => {
    SFX.click(state.soundOn);
    const s = stateRef.current;
    setMascotMood(step === 2 || step === 3 ? 'encouraging' : step === 6 ? 'cheering' : 'curious');
    setBubbleText(
      getStepMascotLine(
        id,
        step,
        s.actionDone[id],
        s.observeDone[id],
        s.obsSolved[id],
        s.conclusionSolved[id],
        s.appSolved[id]
      )
    );
    updateState((prev) => ({
      ...prev,
      missionStep: { ...prev.missionStep, [id]: step },
    }));
  };

  // Step 2 (index 1): Save prediction WITHOUT revealing right/wrong yet!
  const handleConfirmPrediction = (id: 1 | 2 | 3 | 4) => {
    const chosen = state.predictions[id];
    const custom = (state.predictionCustom[id] || '').trim();
    if (!chosen && !custom) {
      SFX.tryAgain(state.soundOn);
      showToast('Cậu chọn một dự đoán hoặc viết suy nghĩ của cậu trước nhé!');
      return;
    }
    const m = MISSIONS[id];
    SFX.splash(state.soundOn);
    setMascotMood('encouraging');
    setBubbleText(m.predictionSavedMsg);
    updateState((prev) => ({
      ...prev,
      score: prev.predictions[id] === null && !prev.predictionCustom[id] ? prev.score + 10 : prev.score,
      missionStep: { ...prev.missionStep, [id]: 2 },
    }));
  };

  // Step 6 (index 5): Observation explanation with 3-level progressive hints
  const handleObservation = (id: 1 | 2 | 3 | 4, choiceId: string) => {
    const m = MISSIONS[id];
    const ch = m.obsQuestion.choices.find((c) => c.id === choiceId)!;
    if (ch.correct) {
      SFX.success(state.soundOn);
      setMascotMood('cheering');
      setBubbleText(m.obsQuestion.successSay);
      setObsFeedback((p) => ({ ...p, [id]: 'Chính xác! Cậu bấm tiếp để tự rút ra kết luận nhé!' }));
      updateState((prev) => ({
        ...prev,
        score: prev.obsSolved[id] ? prev.score : prev.score + 25,
        obsSolved: { ...prev.obsSolved, [id]: true },
      }));
    } else {
      const nextTry = (obsAttempts[id] || 0) + 1;
      setObsAttempts((p) => ({ ...p, [id]: nextTry }));
      const hintIdx = Math.min(2, nextTry - 1);
      const hintMsg = m.obsQuestion.hints[hintIdx];
      SFX.tryAgain(state.soundOn);
      setMascotMood(nextTry >= 2 ? 'encouraging' : 'sad');
      setBubbleText(hintMsg);
      setObsFeedback((p) => ({ ...p, [id]: `Chưa đúng rồi (Mức gợi ý ${Math.min(3, nextTry)}/3): ${hintMsg}` }));
    }
  };

  // Step 7 (index 6): Student picks conclusion first, then Giọt Nước summarizes
  const handleConclusionPick = (id: 1 | 2 | 3 | 4, idx: number) => {
    const m = MISSIONS[id];
    if (idx === m.conclusionCorrectIdx) {
      SFX.success(state.soundOn);
      setMascotMood('cheering');
      setBubbleText(m.conclusionSay);
      setConclusionFeedback((p) => ({ ...p, [id]: 'Chuẩn xác! Tớ đã tổng kết sơ đồ chuyển thể cho cậu rồi đấy!' }));
      updateState((prev) => ({
        ...prev,
        score: prev.conclusionSolved[id] ? prev.score : prev.score + 15,
        conclusionSolved: { ...prev.conclusionSolved, [id]: true },
      }));
    } else {
      SFX.tryAgain(state.soundOn);
      setMascotMood('encouraging');
      setBubbleText('Không sao đâu! Cậu nhớ lại xem nước chuyển từ thể nào sang thể nào rồi chọn lại nhé!');
      setConclusionFeedback((p) => ({ ...p, [id]: 'Chưa khớp với thí nghiệm vừa rồi — cậu đọc kỹ lại nhé!' }));
    }
  };

  // Step 8 (index 7): Application challenge with 3-level progressive hints
  const handleApplication = (id: 1 | 2 | 3 | 4, choiceId: string) => {
    const m = MISSIONS[id];
    const ch = m.appChallenge.choices.find((c) => c.id === choiceId)!;
    if (ch.correct) {
      SFX.victory(state.soundOn);
      setMascotMood('cheering');
      setBubbleText(`Tuyệt quá! ${m.appChallenge.explain}`);
      setAppFeedback((p) => ({ ...p, [id]: m.appChallenge.explain }));
      const isNewPiece = !state.completedMissions.includes(id);
      if (isNewPiece) showToast(`🎉 Cậu nhận được ${m.pieceName} & ${m.badgeName}!`);
      updateState((prev) => ({
        ...prev,
        score: prev.score + (prev.appSolved[id] ? 0 : 30) + (isNewPiece ? 20 : 0),
        appSolved: { ...prev.appSolved, [id]: true },
        completedMissions: isNewPiece ? [...prev.completedMissions, id] : prev.completedMissions,
      }));
    } else {
      const nextTry = (appAttempts[id] || 0) + 1;
      setAppAttempts((p) => ({ ...p, [id]: nextTry }));
      const hintIdx = Math.min(2, nextTry - 1);
      const hintMsg = m.appChallenge.hints[hintIdx];
      SFX.tryAgain(state.soundOn);
      setMascotMood(nextTry >= 2 ? 'encouraging' : 'sad');
      setBubbleText(hintMsg);
      setAppFeedback((p) => ({ ...p, [id]: `Thử suy nghĩ thêm nha (Gợi ý ${Math.min(3, nextTry)}/3): ${hintMsg}` }));
    }
  };

  const resetMission = (id: 1 | 2 | 3 | 4) => {
    SFX.click(state.soundOn);
    setActionFeedback((p) => ({ ...p, [id]: '' }));
    setObsFeedback((p) => ({ ...p, [id]: '' }));
    setConclusionFeedback((p) => ({ ...p, [id]: '' }));
    setAppFeedback((p) => ({ ...p, [id]: '' }));
    setObsAttempts((p) => ({ ...p, [id]: 0 }));
    setAppAttempts((p) => ({ ...p, [id]: 0 }));
    labAction('reset');
    setMascotMood('curious');
    setBubbleText(MISSIONS[id].storyPrompt);
    updateState((prev) => ({
      ...prev,
      missionStep: { ...prev.missionStep, [id]: 0 },
      predictions: { ...prev.predictions, [id]: null },
      predictionCustom: { ...prev.predictionCustom, [id]: '' },
      actionDone: { ...prev.actionDone, [id]: false },
      observeDone: { ...prev.observeDone, [id]: false },
      obsSolved: { ...prev.obsSolved, [id]: false },
      conclusionSolved: { ...prev.conclusionSolved, [id]: false },
      appSolved: { ...prev.appSolved, [id]: false },
    }));
    showToast(`🔄 Đã đặt lại Trạm ${id} để cậu thực hiện lại từ đầu!`);
  };

  const prefillWorksheet = () => {
    SFX.success(state.soundOn);
    const p1 = state.predictions[1]
      ? MISSIONS[1].predictionChoices.find((c) => c.id === state.predictions[1])?.text
      : state.predictionCustom[1] || 'Chưa dự đoán';
    updateState((prev) => ({
      ...prev,
      worksheet: {
        ...prev.worksheet,
        prediction: prev.worksheet.prediction || `Ở Trạm 1 mình dự đoán: ${p1}.`,
        observations:
          prev.worksheet.observations ||
          '- Trạm 1: Viên đá 3D thu nhỏ dần và tan thành nước lỏng dưới nắng.\n- Trạm 2: Áo phơi ở nơi có nắng và quạt gió khô nhanh nhất.\n- Trạm 3: Giọt nước bám bên ngoài thành cốc nước đá 4°C.\n- Trạm 4: Nước lỏng trong khay ở ngăn đông (-12°C) tạo thành các viên đá rắn.',
        results:
          prev.worksheet.results ||
          'Nhiệt độ cao và gió giúp nóng chảy, bay hơi nhanh. Nhiệt độ lạnh giúp hơi nước ngưng tụ và nước lỏng đông đặc thành đá.',
        conclusion:
          prev.worksheet.conclusion ||
          'Nước có 3 thể (rắn, lỏng, khí) và chuyển đổi qua 4 quá trình: Nóng chảy, Bay hơi, Ngưng tụ, Đông đặc.',
        learned:
          prev.worksheet.learned ||
          'Hơi nước là khí vô hình. Sự chuyển thể của nước xảy ra liên tục xung quanh cuộc sống.',
        example:
          prev.worksheet.example ||
          'Vào buổi sáng sớm, hơi nước trong không khí gặp lạnh ngưng tụ thành giọt sương trên lá cây.',
      },
    }));
    showToast('✨ Đã điền gợi ý từ nhật ký thí nghiệm 3D!');
  };

  const confirmFullReset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(structuredClone(DEFAULT_STATE));
    setActionFeedback({});
    setObsFeedback({});
    setConclusionFeedback({});
    setAppFeedback({});
    setObsAttempts({});
    setAppAttempts({});
    setMatchedPairs([]);
    setSelectedLeftPair(null);
    setResetOpen(false);
    showToast('🔄 Đã đặt lại hành trình mới hoàn toàn!');
  };

  const updateWorksheetField = (k: keyof WorksheetData, v: string) => {
    updateState((prev) => ({
      ...prev,
      worksheet: { ...prev.worksheet, [k]: v },
    }));
  };

  const activeStep = activeMissionId ? state.missionStep[activeMissionId] || 0 : 0;
  const currentHints = getContextualHints(state.currentScreen, activeStep);

  const replayGuidance = () => {
    SFX.click(state.soundOn);
    speakGuidance(mascotSay, true);
    if (activeMissionId > 0) {
      setGuideModalOpen(true);
    } else {
      showToast('🔊 Tớ đang đọc lại hướng dẫn cho cậu nhé!');
    }
  };

  const canPauseInHeader =
    activeMissionId > 0 && activeStep === 4 && activeMissionId !== 3;

  return (
    <div className="w-screen h-screen flex flex-col bg-[#eef7ff] overflow-hidden select-none">
      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className="no-print fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-amber-300 border-2 border-white text-amber-950 font-display font-extrabold px-5 py-2 rounded-full shadow-lg text-sm md:text-base">
          {toast}
        </div>
      )}

      {/* CLEAN SINGLE-ROW TOP NAVIGATION BAR (Matches Reference Header Aesthetics) */}
      <header className="no-print h-14 shrink-0 bg-gradient-to-r from-[#e0f4ff] via-white to-[#e6f7ff] border-b-2 border-sky-200 px-3 md:px-5 flex items-center justify-between gap-4 z-30">
        {/* Zone 1: Brand / Back to Map */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => goScreen('portal')}
            className="flex items-center gap-1.5 font-display font-extrabold text-sky-700 text-base md:text-lg whitespace-nowrap cursor-pointer"
          >
            <span className="w-8 h-8 rounded-full bg-sky-500 text-white flex items-center justify-center text-base shadow-sm">
              💧
            </span>
            <span>WATER EXPLORERS</span>
          </button>
          {activeMissionId > 0 && (
            <button
              onClick={() => goScreen('map')}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-display font-bold text-xs whitespace-nowrap cursor-pointer"
            >
              ← Bản đồ
            </button>
          )}
        </div>

        {/* Zone 2: Clean Unboxed Metadata (Score | Lesson & Station) */}
        <div className="hidden md:flex items-center gap-2 text-sm font-bold text-slate-700 whitespace-nowrap">
          <span className="font-mono-num text-amber-600 font-extrabold">⭐ {state.score}</span>
          <span className="text-slate-300">|</span>
          <span className="text-sky-900 font-display font-extrabold">
            {activeMissionId > 0
              ? `Bài: Sự chuyển thể của nước · Trạm ${activeMissionId}: ${MISSIONS[activeMissionId as 1 | 2 | 3 | 4].title}`
              : 'Bài: Sự chuyển thể của nước'}
          </span>
          <span className="text-slate-300">|</span>
          <span className="font-mono-num text-emerald-700">{state.completedMissions.length}/4 mảnh</span>
        </div>

        {/* Zone 3: Functional Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {canPauseInHeader && (
            <button
              onClick={() => labAction('toggleRun')}
              className={`btn-3d px-3 py-1.5 text-xs text-white ${
                isSimRunning ? 'bg-orange-500' : 'bg-emerald-600'
              }`}
            >
              {isSimRunning ? '⏸ Tạm dừng' : '▶ Tiếp tục'}
            </button>
          )}
          {activeMissionId > 0 ? (
            <>
              <button
                onClick={replayGuidance}
                className="btn-3d px-3 py-1.5 bg-sky-50 border border-sky-300 text-sky-900 text-xs"
              >
                🔊 Xem lại hướng dẫn
              </button>
              <button
                onClick={() => resetMission(activeMissionId as 1 | 2 | 3 | 4)}
                className="btn-3d px-2.5 py-1.5 bg-slate-100 border border-slate-300 text-slate-700 text-xs"
              >
                🔄 Làm lại
              </button>
            </>
          ) : (
            <nav className="hidden sm:flex items-center gap-3 text-xs md:text-sm font-display font-bold text-sky-900 mr-1">
              <button
                onClick={() => goScreen('map')}
                className={`hover:text-orange-600 cursor-pointer whitespace-nowrap ${
                  state.currentScreen === 'map' ? 'underline decoration-2 underline-offset-4 text-sky-700' : ''
                }`}
              >
                Bản đồ
              </button>
              <button
                onClick={() => goScreen('guide')}
                className={`hover:text-orange-600 cursor-pointer whitespace-nowrap ${
                  state.currentScreen === 'guide' ? 'underline decoration-2 underline-offset-4 text-sky-700' : ''
                }`}
              >
                Hướng dẫn
              </button>
              <button
                onClick={() => goScreen('worksheet')}
                className={`hover:text-orange-600 cursor-pointer whitespace-nowrap ${
                  state.currentScreen === 'worksheet' ? 'underline decoration-2 underline-offset-4 text-sky-700' : ''
                }`}
              >
                Phiếu khám phá
              </button>
            </nav>
          )}

          <button
            onClick={() => {
              const nextSound = !state.soundOn;
              SFX.click(nextSound);
              if (!nextSound && 'speechSynthesis' in window) window.speechSynthesis.cancel();
              updateState((p) => ({ ...p, soundOn: nextSound }));
            }}
            className="w-8 h-8 rounded-full bg-white border border-sky-200 flex items-center justify-center text-sm cursor-pointer shadow-sm"
            title="Bật/Tắt âm thanh"
          >
            {state.soundOn ? '🔊' : '🔇'}
          </button>
          <button
            onClick={() => {
              SFX.click(state.soundOn);
              setHintLevel(1);
              setHelpOpen(true);
            }}
            className="btn-3d px-3 py-1.5 bg-orange-500 text-white text-xs shadow-sm"
          >
            Gợi ý
          </button>
        </div>
      </header>

      {/* MAIN SPLIT-SCREEN WORKSPACE: 60% LEFT 3D STAGE + 40% RIGHT QUESTION & PRACTICE PANEL */}
      <main className="no-print flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* LEFT 60%: INTERACTIVE 3D EXPERIMENT WORLD + FLOATING MASCOT CHAT BUBBLE */}
        <section className="relative w-full lg:w-[60%] h-[48vh] lg:h-full overflow-hidden bg-sky-200 shrink-0">
          <div
            ref={canvasHostRef}
            className="w-full h-full"
            aria-label="Không gian thí nghiệm 3D Water Explorers"
          />

          {/* FLOATING CARTOON SPEECH BUBBLE TETHERED TO 3D GIỌT NƯỚC (Never placed in right panel) */}
          {state.currentScreen !== 'worksheet' && (
            <div
              ref={bubbleHostRef}
              className="pointer-events-none absolute z-20 max-w-[260px] md:max-w-[295px]"
              style={{
                left: '26%',
                top: '30%',
                transform: 'translate(-15%, -108%)',
                transition: 'opacity 0.18s ease',
              }}
            >
              <div
                key={mascotMsgKey}
                className="bubble-pop pointer-events-auto relative bg-white border-2 border-sky-300 rounded-2xl px-3.5 py-2.5 shadow-xl"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="m-0 text-xs md:text-sm font-bold text-slate-800 leading-snug">
                    {mascotSay}
                  </p>
                  <button
                    onClick={() => {
                      SFX.click(state.soundOn);
                      speakGuidance(mascotSay, true);
                    }}
                    className="shrink-0 w-6 h-6 rounded-full bg-sky-100 hover:bg-sky-200 text-sky-800 text-xs flex items-center justify-center cursor-pointer"
                    title="Nghe tớ đọc lại nhé"
                  >
                    🔊
                  </button>
                </div>
                {/* Cartoon Pointer Tail directed down-left toward 3D Giọt Nước */}
                <div
                  className="absolute -bottom-2.5 left-6 w-4 h-4 bg-white border-r-2 border-b-2 border-sky-300 rotate-45"
                  aria-hidden="true"
                />
              </div>
            </div>
          )}

          {/* Subtle Interaction Tip Strip in bottom-left corner of 3D stage */}
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 bg-white/90 border border-sky-200 rounded-lg px-2.5 py-1 text-[11px] font-bold text-sky-900 shadow-sm">
            🖱️ Kéo thả vật thể 3D · Kéo nền để xoay góc nhìn
          </div>
        </section>

        {/* RIGHT 40%: UNIFIED WARM-CREAM QUESTION & PRACTICE PANEL */}
        <aside className="w-full lg:w-[40%] flex-1 lg:h-full bg-[#fffaf0] border-t-2 lg:border-t-0 lg:border-l-2 border-sky-200 overflow-y-auto p-4 md:p-6 flex flex-col justify-between gap-4">
          {/* PORTAL RIGHT PANEL */}
          {state.currentScreen === 'portal' && (
            <div className="flex flex-col justify-between h-full gap-4">
              <div className="flex flex-col gap-3">
                <div className="text-xs font-extrabold text-orange-600 uppercase tracking-wide">
                  CHÀO MỪNG CẬU ĐẾN VỚI
                </div>
                <h1 className="font-display font-extrabold text-2xl md:text-3xl text-slate-900 m-0 leading-tight">
                  Cuộc phiêu lưu giải mã bí mật của nước
                </h1>
                <p className="text-sm font-bold text-slate-600 m-0 leading-relaxed">
                  Tớ là Giọt Nước! Cậu hãy cùng tớ xoay mô hình 3D, dự đoán, tự tay thực hành 4 thí nghiệm và thu thập đủ 4 mảnh ghép bản đồ kỳ diệu nhé!
                </p>

                <div className="bg-white border border-sky-200 rounded-2xl p-4 flex flex-col gap-2 shadow-sm">
                  <div className="font-display font-extrabold text-sm text-sky-900">
                    4 Vùng Đất Cậu Sắp Khám Phá:
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-bold text-slate-700">
                    {([1, 2, 3, 4] as const).map((id) => (
                      <div key={id} className="bg-sky-50/70 border border-sky-100 rounded-xl px-3 py-2">
                        {MISSIONS[id].badgeIcon} {MISSIONS[id].title}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2">
                <button
                  onClick={() => goScreen('guide')}
                  className="btn-3d w-full py-3.5 bg-gradient-to-b from-amber-400 to-orange-500 text-white text-lg shadow-md"
                >
                  ▶ Bắt đầu phiêu lưu
                </button>
                {state.completedMissions.length > 0 && (
                  <button
                    onClick={() => goScreen('map')}
                    className="btn-3d w-full py-2.5 bg-sky-600 text-white text-sm"
                  >
                    🗺️ Tiếp tục bản đồ ({state.completedMissions.length}/4 mảnh)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* GUIDE RIGHT PANEL */}
          {state.currentScreen === 'guide' && (
            <div className="flex flex-col justify-between h-full gap-4">
              <div className="flex flex-col gap-3">
                <div className="text-xs font-extrabold text-sky-700 uppercase">HƯỚNG DẪN THÁM HIỂM</div>
                <h2 className="font-display font-extrabold text-2xl text-slate-900 m-0">
                  4 bước khám phá cùng tớ
                </h2>
                <div className="flex flex-col gap-2">
                  {GUIDE_STEPS.map((st, idx) => (
                    <button
                      key={st.num}
                      onClick={() => {
                        SFX.click(state.soundOn);
                        setGuideStepIdx(idx);
                        setBubbleText(`Bước ${st.num} – ${st.title}: ${st.desc}`);
                      }}
                      className={`text-left p-3 rounded-2xl border-2 transition cursor-pointer ${
                        guideStepIdx === idx
                          ? 'bg-white border-sky-500 shadow-sm'
                          : 'bg-white/70 border-slate-200 hover:border-sky-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 mb-0.5">
                        <span
                          className={`w-6 h-6 rounded-full ${st.color} text-white font-display font-extrabold text-xs flex items-center justify-center`}
                        >
                          {st.num}
                        </span>
                        <span className="font-display font-extrabold text-sm md:text-base text-slate-900">
                          {st.title}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-600 m-0 pl-8">{st.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => goScreen('map')}
                className="btn-3d w-full py-3 bg-emerald-600 text-white text-base shadow-md"
              >
                Sẵn sàng lên đường ❯
              </button>
            </div>
          )}

          {/* MAP RIGHT PANEL */}
          {state.currentScreen === 'map' && (
            <div className="flex flex-col justify-between h-full gap-4">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-extrabold text-sky-700 uppercase">BẢN ĐỒ HÀNH TRÌNH</div>
                    <h2 className="font-display font-extrabold text-2xl text-slate-900 m-0">
                      Chọn trạm thí nghiệm
                    </h2>
                  </div>
                  <span className="font-mono-num font-extrabold text-sm text-emerald-700">
                    {state.completedMissions.length}/4 mảnh
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-300"
                    style={{ width: `${(state.completedMissions.length / 4) * 100}%` }}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  {([1, 2, 3, 4] as const).map((id) => {
                    const m = MISSIONS[id];
                    const done = state.completedMissions.includes(id);
                    const unlocked = id === 1 || state.completedMissions.includes(id - 1);
                    return (
                      <div
                        key={id}
                        onClick={() => {
                          const ctrl = activeCtrlRef.current as WorldController | null;
                          ctrl?.focusIsland?.(id);
                        }}
                        className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-3 cursor-pointer ${
                          done
                            ? 'bg-emerald-50 border-emerald-400'
                            : unlocked
                              ? 'bg-white border-amber-400 shadow-sm'
                              : 'bg-slate-50 border-slate-200 opacity-75'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-extrabold text-orange-600">
                            TRẠM {id} · {m.landName}
                          </div>
                          <div className="font-display font-extrabold text-base text-slate-900">
                            {m.badgeIcon} {m.title}
                          </div>
                          <div className="text-xs font-semibold text-slate-500">{m.process}</div>
                        </div>
                        <button
                          disabled={!unlocked}
                          onClick={(e) => {
                            e.stopPropagation();
                            goScreen(`mission-${id}` as ScreenId);
                          }}
                          className={`btn-3d py-2 px-4 text-xs shrink-0 ${
                            done
                              ? 'bg-emerald-600 text-white'
                              : unlocked
                                ? 'bg-orange-500 text-white'
                                : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {done ? '🔁 Chơi lại' : unlocked ? '▶ Khám phá' : `Khóa`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
                <button
                  onClick={() => {
                    if (state.completedMissions.length < 4) {
                      SFX.tryAgain(state.soundOn);
                      showToast('Cậu hoàn thành đủ 4 trạm để mở Thử thách tổng kết nhé!');
                    } else {
                      goScreen('final');
                    }
                  }}
                  className="btn-3d flex-1 py-2.5 bg-violet-600 text-white text-sm"
                >
                  🏆 Thử thách tổng kết ({state.completedMissions.length}/4)
                </button>
                <button
                  onClick={() => setResetOpen(true)}
                  className="btn-3d px-3 py-2.5 bg-white border border-slate-300 text-slate-700 text-xs"
                >
                  🔄 Đặt lại
                </button>
              </div>
            </div>
          )}

          {/* MISSIONS 1 TO 4 RIGHT PANEL — STRICT 8-STEP SINGLE-STEP VIEW */}
          {activeMissionId > 0 && (() => {
            const id = activeMissionId as 1 | 2 | 3 | 4;
            const m = MISSIONS[id];
            const step = state.missionStep[id] || 0;
            const predChosen = state.predictions[id];
            const predCustom = state.predictionCustom[id] || '';
            const actionDone = state.actionDone[id];
            const observeDone = state.observeDone[id];
            const obsSolved = state.obsSolved[id];
            const conclusionSolved = state.conclusionSolved[id];
            const appSolved = state.appSolved[id];

            return (
              <div className="flex flex-col justify-between h-full gap-4">
                <div className="flex flex-col gap-3">
                  {/* Mission Header & Progress Bar (Matches Reference Card Style) */}
                  <div>
                    <div className="text-xs font-extrabold text-orange-600 uppercase tracking-wide">
                      NHIỆM VỤ · TRẠM {id}
                    </div>
                    <h2 className="font-display font-extrabold text-2xl text-slate-900 m-0">
                      {m.title}
                    </h2>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-600 mt-1.5 mb-1">
                      <span>Tiến độ: {step + 1}/8</span>
                      <span className="text-sky-800 font-display font-extrabold">{STEP_LABELS[step]}</span>
                    </div>
                    <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-300"
                        style={{ width: `${((step + 1) / 8) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* SINGLE ACTIVE STEP CARD (NO GIỌT NƯỚC DIALOGUE INSIDE THIS PANEL) */}
                  <div className="bg-white border-2 border-sky-200 rounded-2xl p-4 shadow-sm flex flex-col gap-3">
                    {/* BƯỚC 1: KHÁM PHÁ TÌNH HUỐNG */}
                    {step === 0 && (
                      <>
                        <div className="text-xs font-extrabold text-sky-700 uppercase">
                          Bước 1 · Khám phá tình huống
                        </div>
                        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-sm font-bold text-slate-800">
                          {m.storyGoal}
                        </div>
                        <p className="text-xs font-semibold text-slate-600 m-0">
                          Cậu quan sát bối cảnh 3D bên trái, sau đó nhấn nút bên dưới để bắt đầu dự đoán nhé!
                        </p>
                        <button
                          onClick={() => setMissionStep(id, 1)}
                          className="btn-3d w-full py-3 bg-gradient-to-b from-amber-400 to-orange-500 text-white text-base shadow-md"
                        >
                          Cùng dự đoán nhé! ❯
                        </button>
                      </>
                    )}

                    {/* BƯỚC 2: DỰ ĐOÁN (Không tiết lộ đúng/sai ngay!) */}
                    {step === 1 && (
                      <>
                        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3">
                          <div className="text-xs font-extrabold text-sky-700 mb-1">
                            Câu hỏi dự đoán:
                          </div>
                          <div className="font-display font-extrabold text-base text-slate-900">
                            {m.predictionQuestion}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          {m.predictionChoices.map((c, idx) => (
                            <button
                              key={c.id}
                              onClick={() => {
                                SFX.click(state.soundOn);
                                updateState((prev) => ({
                                  ...prev,
                                  predictions: { ...prev.predictions, [id]: c.id },
                                }));
                              }}
                              className={`p-3 rounded-xl border-2 text-left font-bold text-sm flex items-center gap-2.5 cursor-pointer transition ${
                                predChosen === c.id
                                  ? 'bg-sky-50 border-sky-500 text-sky-950 shadow-sm'
                                  : 'bg-[#fffaf0] border-amber-200 hover:border-sky-400'
                              }`}
                            >
                              <span className="w-7 h-7 rounded-full bg-sky-600 text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span>{c.text}</span>
                            </button>
                          ))}
                        </div>

                        <input
                          type="text"
                          value={predCustom}
                          onChange={(e) =>
                            updateState((prev) => ({
                              ...prev,
                              predictionCustom: { ...prev.predictionCustom, [id]: e.target.value },
                            }))
                          }
                          placeholder="Hoặc viết thêm dự đoán của cậu tại đây..."
                          className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-xs md:text-sm bg-slate-50"
                        />

                        <button
                          onClick={() => handleConfirmPrediction(id)}
                          className="btn-3d w-full py-3 bg-gradient-to-b from-amber-400 to-orange-500 text-white text-base shadow-md"
                        >
                          Xác nhận dự đoán ❯
                        </button>
                      </>
                    )}

                    {/* BƯỚC 3: HƯỚNG DẪN THAO TÁC */}
                    {step === 2 && (
                      <>
                        <div className="bg-amber-50 border border-amber-300 rounded-xl p-3">
                          <div className="text-xs font-extrabold text-amber-800 uppercase mb-1">
                            Hướng dẫn thao tác 3D
                          </div>
                          <div className="font-display font-extrabold text-base text-amber-950">
                            {m.guideActionTitle}
                          </div>
                        </div>
                        <p className="text-xs md:text-sm font-semibold text-slate-600 m-0">
                          Hãy nhìn mũi tên màu vàng nhấp nhô bên khung thí nghiệm 3D! Bấm “Bắt đầu thực hành” để tự tay thao tác nhé.
                        </p>
                        <button
                          onClick={() => setMissionStep(id, 3)}
                          className="btn-3d w-full py-3 bg-gradient-to-b from-amber-400 to-orange-500 text-white text-base shadow-md"
                        >
                          Bắt đầu thực hành ❯
                        </button>
                      </>
                    )}

                    {/* BƯỚC 4: THỰC HÀNH TRỰC TIẾP TRONG 3D */}
                    {step === 3 && (
                      <>
                        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3">
                          <div className="text-xs font-extrabold text-sky-700 uppercase mb-1">
                            Yêu cầu thực hành
                          </div>
                          <div className="font-display font-extrabold text-base text-slate-900">
                            {m.guideActionTitle}
                          </div>
                        </div>

                        {id === 1 && (
                          <div className="flex flex-col gap-2">
                            <span className="text-xs font-bold text-slate-600">
                              Kéo trực tiếp viên đá 3D bên trái sang ô Ánh nắng (hoặc chọn nhanh vị trí):
                            </span>
                            <div className="grid grid-cols-3 gap-2">
                              {(['sun', 'shade', 'cold'] as const).map((zk) => (
                                <button
                                  key={zk}
                                  onClick={() => labAction('setZone', zk)}
                                  className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                                    telemetry.m1Zone === zk
                                      ? 'bg-orange-500 text-white border-orange-600'
                                      : 'bg-white text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {zk === 'sun' ? '☀️ Ánh nắng' : zk === 'shade' ? '🌳 Bóng râm' : '❄️ Nơi lạnh'}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {id === 2 && (
                          <div className="flex flex-col gap-2">
                            <span className="text-xs font-bold text-slate-600">
                              Kéo chiếc Áo Hồng 3D bên trái từ bóng râm sang vùng Nắng hoặc Quạt gió:
                            </span>
                            <div className="flex gap-2 flex-wrap">
                              <button
                                onClick={() => labAction('movePinkToWind')}
                                className="btn-3d flex-1 py-2 px-3 bg-sky-600 text-white text-xs"
                              >
                                👕 Đưa Áo Hồng ra trước Quạt gió
                              </button>
                              <button
                                onClick={() => labAction('toggleFan')}
                                className={`btn-3d py-2 px-3 text-xs border ${
                                  telemetry.m2FanOn
                                    ? 'bg-sky-100 text-sky-900 border-sky-400'
                                    : 'bg-white text-slate-700 border-slate-300'
                                }`}
                              >
                                🌀 Quạt: {telemetry.m2FanOn ? 'BẬT' : 'TẮT'}
                              </button>
                            </div>
                          </div>
                        )}

                        {id === 3 && (
                          <div className="flex flex-col gap-2">
                            <span className="text-xs font-bold text-slate-600">
                              Nhấp trực tiếp vào Kính lúp 3D bên phải cốc nước đá để phóng đại thành cốc:
                            </span>
                            <button
                              onClick={() => labAction('toggleMagnifier')}
                              className="btn-3d w-full py-2.5 bg-sky-600 text-white text-sm"
                            >
                              🔍 Bật Kính lúp 3D ngay
                            </button>
                          </div>
                        )}

                        {id === 4 && (
                          <div className="flex flex-col gap-2">
                            <span className="text-xs font-bold text-slate-600">
                              {telemetry.m4Filled
                                ? 'Bước 2: Kéo khay nước lên Ngăn đông tủ lạnh màu xanh phía trên:'
                                : 'Bước 1: Nhấp vào Bình nước 3D để rót đầy khay:'}
                            </span>
                            <button
                              onClick={() => labAction('pour')}
                              disabled={telemetry.m4Filled}
                              className="btn-3d w-full py-2 bg-sky-600 text-white text-xs"
                            >
                              🫗 {telemetry.m4Filled ? 'Đã rót đầy khay nước' : '1. Rót nước vào khay 3D'}
                            </button>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(['counter', 'freezer', 'fridge'] as const).map((zk) => (
                                <button
                                  key={zk}
                                  onClick={() => labAction('setZone', zk)}
                                  className={`py-2 px-2 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                                    telemetry.m4Zone === zk
                                      ? 'bg-indigo-600 text-white border-indigo-700'
                                      : 'bg-white text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {zk === 'counter' ? '☀️ Bàn' : zk === 'freezer' ? '❄️ Ngăn đông' : '🥬 Ngăn mát'}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {actionFeedback[id] && (
                          <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 text-xs font-bold text-amber-950">
                            {actionFeedback[id]}
                          </div>
                        )}

                        {actionDone && (
                          <button
                            onClick={() => setMissionStep(id, 4)}
                            className="btn-3d w-full py-2.5 bg-emerald-600 text-white text-sm"
                          >
                            Sang bước Quan sát ❯
                          </button>
                        )}
                      </>
                    )}

                    {/* BƯỚC 5: QUAN SÁT THÍ NGHIỆM */}
                    {step === 4 && (
                      <>
                        <div className="text-xs font-extrabold text-sky-700 uppercase">
                          Bước 5 · Quan sát hiện tượng
                        </div>

                        {id === 1 && (
                          <div className="flex flex-col gap-2.5">
                            <div className="grid grid-cols-3 gap-2 font-mono-num text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                              <div>🌡️ {telemetry.m1Temp ?? 22}°C</div>
                              <div>⏱️ {formatClock(telemetry.m1Seconds)}</div>
                              <div className="text-sky-700">💧 {Math.round(telemetry.m1Melt ?? 0)}%</div>
                            </div>
                            <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-sky-500 transition-all duration-300"
                                style={{ width: `${telemetry.m1Melt ?? 0}%` }}
                              />
                            </div>
                            <div className="flex gap-2 flex-wrap">
                              <button
                                onClick={() => labAction('toggleRun')}
                                className={`btn-3d flex-1 py-2 text-xs text-white ${
                                  telemetry.m1Running ? 'bg-orange-500' : 'bg-emerald-600'
                                }`}
                              >
                                {telemetry.m1Running ? '⏸ Tạm dừng' : '▶ Tiếp tục / Chạy lại'}
                              </button>
                              <button
                                onClick={() => labAction('toggleHeat')}
                                className={`btn-3d py-2 px-3 text-xs border ${
                                  telemetry.m1HeatOn
                                    ? 'bg-amber-400 text-amber-950 border-amber-500'
                                    : 'bg-slate-100 text-slate-700 border-slate-300'
                                }`}
                              >
                                🔥 Nhiệt: {telemetry.m1HeatOn ? 'BẬT' : 'TẮT'}
                              </button>
                            </div>
                          </div>
                        )}

                        {id === 2 && (
                          <div className="flex flex-col gap-2.5">
                            <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                              <label className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
                                ☀️ Nắng:
                                <input
                                  type="range"
                                  min={1}
                                  max={3}
                                  value={telemetry.m2SunLevel ?? 2}
                                  onChange={(e) => labAction('setSun', Number(e.target.value))}
                                />
                              </label>
                              <button
                                onClick={() => labAction('toggleFan')}
                                className={`btn-3d px-3 py-1 text-xs border ${
                                  telemetry.m2FanOn
                                    ? 'bg-sky-500 text-white border-sky-600'
                                    : 'bg-white text-slate-700 border-slate-300'
                                }`}
                              >
                                🌀 Quạt: {telemetry.m2FanOn ? 'BẬT' : 'TẮT'}
                              </button>
                              <span className="font-mono-num text-xs font-bold">
                                ⏱️ {formatClock(telemetry.m2Seconds)}
                              </span>
                            </div>

                            <div className="flex flex-col gap-1.5">
                              {(telemetry.m2Shirts || []).map((sh) => (
                                <div key={sh.id} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                                  <div className="flex justify-between text-xs font-bold mb-1">
                                    <span>
                                      {sh.name} ({sh.zone === 'sun' ? 'Nắng' : sh.zone === 'wind' ? 'Gió' : 'Râm'})
                                    </span>
                                    <span className="font-mono-num text-emerald-700">{Math.round(sh.dry)}%</span>
                                  </div>
                                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-sky-500 transition-all"
                                      style={{ width: `${sh.dry}%` }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>

                            <button
                              onClick={() => labAction('toggleRun')}
                              className={`btn-3d w-full py-2 text-xs text-white ${
                                telemetry.m2Running ? 'bg-orange-500' : 'bg-emerald-600'
                              }`}
                            >
                              {telemetry.m2Running ? '⏸ Tạm dừng' : '▶ Tiếp tục phơi'}
                            </button>
                          </div>
                        )}

                        {id === 3 && (
                          <div className="flex flex-col gap-2.5">
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => labAction('setIcy', true)}
                                className={`py-2 px-3 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                                  telemetry.m3IsIcy
                                    ? 'bg-sky-600 text-white border-sky-700'
                                    : 'bg-white text-slate-700 border-slate-200'
                                }`}
                              >
                                🧊 Cốc nước đá (4°C)
                              </button>
                              <button
                                onClick={() => labAction('setIcy', false)}
                                className={`py-2 px-3 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                                  !telemetry.m3IsIcy
                                    ? 'bg-orange-500 text-white border-orange-600'
                                    : 'bg-white text-slate-700 border-slate-200'
                                }`}
                              >
                                🥛 Nước thường (26°C)
                              </button>
                            </div>
                            <button
                              onClick={() => labAction('toggleMagnifier')}
                              className="btn-3d w-full py-2 bg-violet-600 text-white text-xs"
                            >
                              🔍 {telemetry.m3MagnifierOn ? 'Thu nhỏ góc nhìn' : 'Soi gần Kính lúp 3D'}
                            </button>
                            <div className="text-xs font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl p-2.5">
                              🫧 Hạt xanh nhạt = hơi nước vô hình · 💧 Giọt đậm = nước ngưng tụ bám ngoài thành cốc
                            </div>
                          </div>
                        )}

                        {id === 4 && (
                          <div className="flex flex-col gap-2.5">
                            <div className="grid grid-cols-3 gap-2 font-mono-num text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                              <div>🌡️ {Math.round(telemetry.m4Temp ?? 24)}°C</div>
                              <div>⏱️ {formatClock(telemetry.m4Seconds)}</div>
                              <div className="text-indigo-700">🧊 {Math.round(telemetry.m4FreezePct ?? 0)}%</div>
                            </div>
                            <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-indigo-500 transition-all duration-300"
                                style={{ width: `${telemetry.m4FreezePct ?? 0}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <label className="flex items-center gap-1.5 text-xs font-extrabold text-indigo-900">
                                Mức lạnh:
                                <input
                                  type="range"
                                  min={1}
                                  max={3}
                                  value={telemetry.m4CoolPower ?? 2}
                                  onChange={(e) => labAction('setCool', Number(e.target.value))}
                                />
                              </label>
                              <button
                                onClick={() => labAction('toggleRun')}
                                disabled={!telemetry.m4Filled}
                                className={`btn-3d px-4 py-2 text-xs text-white ${
                                  telemetry.m4Running ? 'bg-orange-500' : 'bg-emerald-600'
                                }`}
                              >
                                {telemetry.m4Running ? '⏸ Tạm dừng' : '▶ Tiếp tục làm lạnh'}
                              </button>
                            </div>
                          </div>
                        )}

                        <button
                          disabled={!observeDone}
                          onClick={() => setMissionStep(id, 5)}
                          className="btn-3d w-full py-3 bg-emerald-600 text-white text-sm md:text-base"
                        >
                          {observeDone ? 'Tiếp tục: Giải thích hiện tượng ❯' : '⏳ Đang chạy thí nghiệm...'}
                        </button>
                      </>
                    )}

                    {/* BƯỚC 6: GIẢI THÍCH (Gợi ý 3 mức khi sai) */}
                    {step === 5 && (
                      <>
                        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3">
                          <div className="text-xs font-extrabold text-sky-700 mb-1">
                            Câu hỏi giải thích:
                          </div>
                          <div className="font-display font-extrabold text-base text-slate-900">
                            {m.obsQuestion.q}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          {m.obsQuestion.choices.map((c, idx) => (
                            <button
                              key={c.id}
                              onClick={() => handleObservation(id, c.id)}
                              className={`p-3 rounded-xl border-2 text-left font-bold text-sm flex items-center gap-2.5 cursor-pointer ${
                                obsSolved && c.correct
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                                  : 'bg-[#fffaf0] border-amber-200 hover:border-sky-400'
                              }`}
                            >
                              <span className="w-7 h-7 rounded-full bg-sky-600 text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span>{c.text}</span>
                            </button>
                          ))}
                        </div>

                        {obsFeedback[id] && (
                          <div
                            className={`rounded-xl p-2.5 text-xs font-bold border ${
                              obsSolved
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                : 'bg-amber-50 border-amber-300 text-amber-950'
                            }`}
                          >
                            {obsFeedback[id]}
                          </div>
                        )}

                        {obsSolved && (
                          <button
                            onClick={() => setMissionStep(id, 6)}
                            className="btn-3d w-full py-3 bg-emerald-600 text-white text-base"
                          >
                            Rút ra kết luận ❯
                          </button>
                        )}
                      </>
                    )}

                    {/* BƯỚC 7: KẾT LUẬN (Cậu tự rút ra kết luận trước, sau đó tớ khái quát) */}
                    {step === 6 && (
                      <>
                        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3">
                          <div className="text-xs font-extrabold text-sky-700 mb-1">
                            Tự rút ra kết luận khoa học:
                          </div>
                          <div className="font-display font-extrabold text-sm md:text-base text-slate-900">
                            {m.conclusionPrompt}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          {m.conclusionOptions.map((opt, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleConclusionPick(id, idx)}
                              className={`p-3 rounded-xl border-2 text-left font-bold text-xs md:text-sm flex items-center gap-2.5 cursor-pointer ${
                                conclusionSolved && idx === m.conclusionCorrectIdx
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                                  : 'bg-[#fffaf0] border-amber-200 hover:border-sky-400'
                              }`}
                            >
                              <span className="w-6 h-6 rounded-full bg-sky-600 text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span>{opt}</span>
                            </button>
                          ))}
                        </div>

                        {conclusionFeedback[id] && (
                          <div
                            className={`rounded-xl p-2.5 text-xs font-bold border ${
                              conclusionSolved
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                : 'bg-amber-50 border-amber-300 text-amber-950'
                            }`}
                          >
                            {conclusionFeedback[id]}
                          </div>
                        )}

                        {conclusionSolved && (
                          <div className="flex flex-col gap-2.5">
                            <div className="flex items-center justify-center gap-2 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2.5 font-display font-extrabold text-xs md:text-sm">
                              <span className="bg-white px-2.5 py-1 rounded-lg border border-sky-300">
                                {m.diagram.from}
                              </span>
                              <span className="text-orange-600 text-xs text-center">
                                {m.diagram.arrow}
                                <br />➔
                              </span>
                              <span className="bg-white px-2.5 py-1 rounded-lg border border-sky-300">
                                {m.diagram.to}
                              </span>
                            </div>
                            <button
                              onClick={() => setMissionStep(id, 7)}
                              className="btn-3d w-full py-3 bg-emerald-600 text-white text-base"
                            >
                              Sang Thử thách vận dụng ❯
                            </button>
                          </div>
                        )}
                      </>
                    )}

                    {/* BƯỚC 8: THỬ THÁCH VẬN DỤNG */}
                    {step === 7 && (
                      <>
                        <div className="bg-sky-50 border border-sky-200 rounded-xl p-3">
                          <div className="text-xs font-extrabold text-orange-600 mb-1">
                            Thử thách vận dụng:
                          </div>
                          <div className="font-display font-extrabold text-sm md:text-base text-slate-900">
                            {m.appChallenge.q}
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          {m.appChallenge.choices.map((c, idx) => (
                            <button
                              key={c.id}
                              onClick={() => handleApplication(id, c.id)}
                              className={`p-3 rounded-xl border-2 text-left font-bold text-xs md:text-sm flex items-center gap-2.5 cursor-pointer ${
                                appSolved && c.correct
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                                  : 'bg-[#fffaf0] border-amber-200 hover:border-sky-400'
                              }`}
                            >
                              <span className="w-6 h-6 rounded-full bg-sky-600 text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span>{c.text}</span>
                            </button>
                          ))}
                        </div>

                        {appFeedback[id] && (
                          <div
                            className={`rounded-xl p-3 text-xs md:text-sm font-bold border ${
                              appSolved
                                ? 'bg-amber-50 border-amber-300 text-amber-950'
                                : 'bg-orange-50 border-orange-300 text-orange-900'
                            }`}
                          >
                            {appSolved ? `🏆 ${m.pieceName} & ${m.badgeName}: ` : ''}
                            {appFeedback[id]}
                          </div>
                        )}

                        {appSolved && (
                          <div className="flex flex-col gap-2">
                            {id < 4 ? (
                              <button
                                onClick={() => goScreen(`mission-${id + 1}` as ScreenId)}
                                className="btn-3d w-full py-3 bg-gradient-to-b from-amber-400 to-orange-500 text-white text-base shadow-md"
                              >
                                Sang Trạm {id + 1} ❯
                              </button>
                            ) : (
                              <button
                                onClick={() => goScreen('final')}
                                className="btn-3d w-full py-3 bg-violet-600 text-white text-base shadow-md"
                              >
                                🏆 Vào Thử thách tổng kết ❯
                              </button>
                            )}
                            <button
                              onClick={() => goScreen('map')}
                              className="btn-3d w-full py-2 bg-sky-600 text-white text-xs"
                            >
                              🗺️ Về bản đồ hành trình
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Bottom Step Back / Quick Reset Bar inside Right Panel */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-200 text-xs">
                  {step > 0 ? (
                    <button
                      onClick={() => setMissionStep(id, step - 1)}
                      className="font-bold text-slate-600 hover:text-sky-700 cursor-pointer"
                    >
                      ‹ Quay lại bước trước
                    </button>
                  ) : (
                    <span className="text-slate-400 font-bold">Bước khởi đầu</span>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => resetMission(id)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-700 cursor-pointer"
                    >
                      🔄 Làm lại
                    </button>
                    <button
                      onClick={() => {
                        SFX.click(state.soundOn);
                        setHintLevel(1);
                        setHelpOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-orange-600 cursor-pointer"
                    >
                      Gợi ý
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* FINAL CHALLENGE RIGHT PANEL */}
          {state.currentScreen === 'final' && (
            <div className="flex flex-col gap-3">
              <div>
                <div className="text-xs font-extrabold text-violet-700 uppercase">THỬ THÁCH CUỐI CÙNG</div>
                <h2 className="font-display font-extrabold text-2xl text-slate-900 m-0">
                  Thử thách tổng kết
                </h2>
              </div>

              <div className="flex gap-1.5 flex-wrap">
                {['1. Ghép cặp & Bản đồ', '2. Năm hiện tượng', '3. Kiểm tra 5 câu'].map((lbl, idx) => (
                  <button
                    key={lbl}
                    onClick={() => {
                      SFX.click(state.soundOn);
                      updateState((p) => ({ ...p, finalStep: idx }));
                    }}
                    className={`btn-3d px-3 py-1.5 text-xs border ${
                      state.finalStep === idx
                        ? 'bg-violet-600 text-white border-violet-700'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {state.finalStep === 0 && (
                <div className="bg-white border-2 border-sky-200 rounded-2xl p-4 flex flex-col gap-3">
                  <div className="font-display font-extrabold text-sm text-slate-900">
                    Ghép quá trình ở cột trái với sự chuyển thể tương ứng ở cột phải:
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1.5">
                      {PAIR_DATA.map((p) => {
                        const isM = state.matchPairsDone || matchedPairs.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            disabled={isM}
                            onClick={() => {
                              SFX.click(state.soundOn);
                              setSelectedLeftPair(p.id);
                            }}
                            className={`p-2.5 rounded-xl border-2 text-xs font-extrabold text-left cursor-pointer ${
                              isM
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                : selectedLeftPair === p.id
                                  ? 'bg-sky-100 border-sky-500'
                                  : 'bg-[#fffaf0] border-amber-200'
                            }`}
                          >
                            {p.label} {isM ? '✅' : ''}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {['Lỏng → Khí', 'Lỏng → Rắn', 'Rắn → Lỏng', 'Khí → Lỏng'].map((tgt) => {
                        const pair = PAIR_DATA.find((x) => x.target === tgt)!;
                        const isM = state.matchPairsDone || matchedPairs.includes(pair.id);
                        return (
                          <button
                            key={tgt}
                            disabled={isM}
                            onClick={() => {
                              if (!selectedLeftPair) {
                                showToast('Cậu chọn một quá trình ở cột trái trước nhé!');
                                return;
                              }
                              const sel = PAIR_DATA.find((x) => x.id === selectedLeftPair)!;
                              if (sel.target === tgt) {
                                SFX.success(state.soundOn);
                                const nextM = [...matchedPairs, sel.id];
                                setMatchedPairs(nextM);
                                setSelectedLeftPair(null);
                                setPairFeedback('✅ Chính xác!');
                                updateState((prev) => ({
                                  ...prev,
                                  score: prev.score + 15,
                                  matchPairsDone: nextM.length === 4,
                                }));
                              } else {
                                SFX.tryAgain(state.soundOn);
                                setPairFeedback(`💡 Chưa khớp với ${sel.label}, cậu thử lại nhé!`);
                              }
                            }}
                            className={`p-2.5 rounded-xl border-2 text-xs font-extrabold text-left cursor-pointer ${
                              isM ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : 'bg-white border-slate-200'
                            }`}
                          >
                            {tgt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {pairFeedback && <div className="text-xs font-bold text-sky-900">{pairFeedback}</div>}

                  <button
                    disabled={state.mapAssembled}
                    onClick={() => {
                      SFX.victory(state.soundOn);
                      setMascotMood('cheering');
                      setBubbleText('Tuyệt vời! Bản đồ 3D của chúng mình đã hoàn chỉnh rồi!');
                      updateState((p) => ({ ...p, mapAssembled: true, score: p.score + 30 }));
                    }}
                    className="btn-3d w-full py-2.5 bg-orange-500 text-white text-sm"
                  >
                    {state.mapAssembled ? '✅ Đã ghép bản đồ 3D!' : '🧩 Ghép 4 mảnh vào Bản đồ 3D ngay'}
                  </button>

                  <button
                    disabled={!(state.mapAssembled && state.matchPairsDone)}
                    onClick={() => updateState((p) => ({ ...p, finalStep: 1 }))}
                    className="btn-3d w-full py-2.5 bg-violet-600 text-white text-sm"
                  >
                    Sang phần 2: Năm hiện tượng ❯
                  </button>
                </div>
              )}

              {state.finalStep === 1 && (
                <div className="flex flex-col gap-2">
                  {PHENOMENA_DATA.map((p) => {
                    const ch = state.phenomenaAnswers[p.id];
                    const ok = ch === p.answer;
                    return (
                      <div key={p.id} className="bg-white border border-slate-200 rounded-xl p-2.5">
                        <div className="text-xs font-extrabold text-slate-900 mb-1.5">{p.text}</div>
                        <div className="flex gap-1.5 flex-wrap">
                          {['Nóng chảy', 'Bay hơi', 'Ngưng tụ', 'Đông đặc'].map((opt) => (
                            <button
                              key={opt}
                              onClick={() => {
                                const wasOk = ch === p.answer;
                                if (opt === p.answer) {
                                  SFX.success(state.soundOn);
                                  if (!wasOk) updateState((prev) => ({ ...prev, score: prev.score + 15 }));
                                } else {
                                  SFX.tryAgain(state.soundOn);
                                }
                                updateState((prev) => ({
                                  ...prev,
                                  phenomenaAnswers: { ...prev.phenomenaAnswers, [p.id]: opt },
                                }));
                              }}
                              className={`btn-3d px-2.5 py-1 text-xs border ${
                                ch === opt
                                  ? ok
                                    ? 'bg-emerald-600 text-white border-emerald-700'
                                    : 'bg-orange-500 text-white border-orange-600'
                                  : 'bg-slate-50 text-slate-700 border-slate-300'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                        {ch && (
                          <div className={`text-xs font-bold mt-1 ${ok ? 'text-emerald-700' : 'text-orange-700'}`}>
                            {ok ? `✅ ${p.explain}` : '💡 Cậu nghĩ xem nước chuyển từ thể nào sang thể nào nhé!'}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <button
                    disabled={!PHENOMENA_DATA.every((p) => state.phenomenaAnswers[p.id] === p.answer)}
                    onClick={() => updateState((p) => ({ ...p, finalStep: 2 }))}
                    className="btn-3d w-full py-2.5 bg-violet-600 text-white text-sm"
                  >
                    Sang phần 3: Kiểm tra 5 câu ❯
                  </button>
                </div>
              )}

              {state.finalStep === 2 && (
                <div className="flex flex-col gap-2.5">
                  {QUIZ_DATA.map((q, qIdx) => {
                    const ch = state.quizAnswers[qIdx];
                    const ok = ch === q.correctIdx;
                    return (
                      <div key={qIdx} className="bg-white border border-slate-200 rounded-xl p-2.5">
                        <div className="text-xs font-extrabold text-slate-900 mb-1.5">{q.q}</div>
                        <div className="flex flex-col gap-1">
                          {q.choices.map((cText, cIdx) => {
                            let cls = 'bg-slate-50 border-slate-200';
                            if (state.quizSubmitted) {
                              if (cIdx === q.correctIdx) cls = 'bg-emerald-50 border-emerald-500';
                              else if (ch === cIdx) cls = 'bg-orange-50 border-orange-400';
                            } else if (ch === cIdx) {
                              cls = 'bg-sky-50 border-sky-500';
                            }
                            return (
                              <button
                                key={cIdx}
                                disabled={state.quizSubmitted}
                                onClick={() => {
                                  SFX.click(state.soundOn);
                                  updateState((prev) => ({
                                    ...prev,
                                    quizAnswers: { ...prev.quizAnswers, [qIdx]: cIdx },
                                  }));
                                }}
                                className={`p-2 rounded-lg border text-left text-xs font-bold cursor-pointer ${cls}`}
                              >
                                {String.fromCharCode(65 + cIdx)}. {cText}
                              </button>
                            );
                          })}
                        </div>
                        {state.quizSubmitted && (
                          <div className={`text-xs font-bold mt-1 ${ok ? 'text-emerald-700' : 'text-orange-700'}`}>
                            {ok ? '✅ Chính xác! ' : '📘 Ghi nhớ: '}
                            {q.explain}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {!state.quizSubmitted ? (
                    <button
                      disabled={Object.keys(state.quizAnswers).length < 5}
                      onClick={() => {
                        let corr = 0;
                        QUIZ_DATA.forEach((q, idx) => {
                          if (state.quizAnswers[idx] === q.correctIdx) corr++;
                        });
                        SFX.victory(state.soundOn);
                        updateState((p) => ({
                          ...p,
                          quizSubmitted: true,
                          score: p.score + corr * 20,
                        }));
                      }}
                      className="btn-3d w-full py-2.5 bg-orange-500 text-white text-sm"
                    >
                      ✔ Chấm điểm ({Object.keys(state.quizAnswers).length}/5 câu)
                    </button>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <div className="font-display font-extrabold text-emerald-700 text-base text-center">
                        Kết quả:{' '}
                        {QUIZ_DATA.filter((q, idx) => state.quizAnswers[idx] === q.correctIdx).length} / 5 câu đúng!
                      </div>
                      <button
                        onClick={() => {
                          SFX.victory(state.soundOn);
                          goScreen('victory');
                        }}
                        className="btn-3d w-full py-3 bg-emerald-600 text-white text-base"
                      >
                        🎉 Nhận Vinh Danh ❯
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* VICTORY RIGHT PANEL */}
          {state.currentScreen === 'victory' && (
            <div className="flex flex-col justify-between h-full gap-4">
              <div className="flex flex-col gap-3">
                <div className="text-xs font-extrabold text-orange-600 uppercase">HOÀN THÀNH HÀNH TRÌNH</div>
                <h2 className="font-display font-extrabold text-2xl md:text-3xl text-slate-900 m-0">
                  🎉 Cậu tuyệt vời quá!
                </h2>
                <p className="text-sm font-bold text-slate-700 m-0">
                  Cậu đã cùng tớ giải mã thành công bí mật của nước với 4 huy hiệu và{' '}
                  <span className="font-mono-num text-sky-700">{state.score} điểm</span>!
                </p>

                <div className="grid grid-cols-2 gap-2">
                  {([1, 2, 3, 4] as const).map((id) => (
                    <div
                      key={id}
                      className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 text-xs font-extrabold text-amber-950"
                    >
                      {MISSIONS[id].badgeIcon} {MISSIONS[id].badgeName}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => goScreen('worksheet')}
                  className="btn-3d w-full py-3 bg-emerald-600 text-white text-base"
                >
                  📝 Mở & In Phiếu Khám Phá
                </button>
                <button
                  onClick={() => goScreen('map')}
                  className="btn-3d w-full py-2.5 bg-sky-600 text-white text-sm"
                >
                  🗺️ Xem lại bản đồ hành trình
                </button>
              </div>
            </div>
          )}
        </aside>
      </main>

      {/* WORKSHEET OVERLAY VIEW (Printable A4) */}
      {state.currentScreen === 'worksheet' && (
        <div className="print-only-sheet fixed inset-0 top-14 z-40 overflow-y-auto p-4 md:p-6 flex justify-center items-start bg-sky-900/35">
          <div className="bg-white border-4 border-sky-300 rounded-3xl max-w-4xl w-full p-6 shadow-2xl">
            <div className="no-print flex items-center justify-between gap-2 flex-wrap mb-4">
              <button
                onClick={() => goScreen('map')}
                className="btn-3d px-4 py-1.5 bg-slate-100 border-2 border-slate-300 text-slate-800 text-sm"
              >
                ← Quay lại bản đồ
              </button>
              <div className="flex gap-2">
                <button
                  onClick={prefillWorksheet}
                  className="btn-3d px-4 py-1.5 bg-sky-500 text-white text-sm"
                >
                  ✨ Tự động điền nhật ký 3D
                </button>
                <button
                  onClick={() => window.print()}
                  className="btn-3d px-4 py-1.5 bg-emerald-600 text-white text-sm"
                >
                  🖨️ In / Lưu PDF
                </button>
              </div>
            </div>

            <div className="text-center border-b-2 border-dashed border-sky-200 pb-3 mb-4">
              <h1 className="font-display font-extrabold text-xl md:text-2xl text-sky-800 m-0">
                PHIẾU KHÁM PHÁ KHOA HỌC LỚP 4 – BÍ MẬT CỦA NƯỚC
              </h1>
              <p className="text-sm font-bold text-slate-500 mt-1 mb-0">
                Dự án học tập 3D: Water Explorers · Chủ đề: Sự chuyển thể của nước
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block font-display font-bold text-slate-800 text-sm mb-1">
                  1. Họ và tên của cậu:
                </label>
                <input
                  type="text"
                  value={state.worksheet.name}
                  onChange={(e) => updateWorksheetField('name', e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh An - Lớp 4A"
                  className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-display font-bold text-slate-800 text-sm mb-1">
                  2. Dự đoán ban đầu của cậu:
                </label>
                <input
                  type="text"
                  value={state.worksheet.prediction}
                  onChange={(e) => updateWorksheetField('prediction', e.target.value)}
                  placeholder="Cậu dự đoán nước thay đổi như thế nào?"
                  className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50"
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="block font-display font-bold text-slate-800 text-sm mb-1">
                3. Hiện tượng quan sát được ở từng trạm (Nóng chảy, Bay hơi, Ngưng tụ, Đông đặc):
              </label>
              <textarea
                rows={3}
                value={state.worksheet.observations}
                onChange={(e) => updateWorksheetField('observations', e.target.value)}
                placeholder="Ghi lại những gì cậu quan sát được trong mô phỏng 3D..."
                className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block font-display font-bold text-slate-800 text-sm mb-1">
                  4. Kết quả thí nghiệm:
                </label>
                <textarea
                  rows={2}
                  value={state.worksheet.results}
                  onChange={(e) => updateWorksheetField('results', e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-display font-bold text-slate-800 text-sm mb-1">
                  5. Kết luận khoa học:
                </label>
                <textarea
                  rows={2}
                  value={state.worksheet.conclusion}
                  onChange={(e) => updateWorksheetField('conclusion', e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block font-display font-bold text-slate-800 text-sm mb-1">
                  6. Điều cậu học được:
                </label>
                <textarea
                  rows={2}
                  value={state.worksheet.learned}
                  onChange={(e) => updateWorksheetField('learned', e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50"
                />
              </div>
              <div>
                <label className="block font-display font-bold text-slate-800 text-sm mb-1">
                  7. Ví dụ thực tế về sự chuyển thể của nước:
                </label>
                <textarea
                  rows={2}
                  value={state.worksheet.example}
                  onChange={(e) => updateWorksheetField('example', e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm bg-slate-50"
                />
              </div>
            </div>

            <div className="no-print flex items-center justify-between pt-2 border-t border-slate-200 text-xs font-bold text-emerald-700">
              <span>💾 Tiến trình & phiếu học tập được tự động lưu trên trình duyệt này.</span>
              <button
                onClick={() =>
                  updateState((p) => ({
                    ...p,
                    worksheet: structuredClone(DEFAULT_STATE.worksheet),
                  }))
                }
                className="btn-3d px-3 py-1 bg-slate-100 border border-slate-300 text-slate-700"
              >
                🧹 Xóa phiếu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MISSION STEP GUIDE RECAP MODAL */}
      {guideModalOpen && activeMissionId > 0 && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border-4 border-sky-300 rounded-3xl max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display font-extrabold text-lg text-sky-800 m-0">
                📖 Tớ nhắc lại {STEP_LABELS[activeStep]}
              </h3>
              <button
                onClick={() => setGuideModalOpen(false)}
                className="btn-3d px-3 py-1 bg-slate-100 border border-slate-300 text-xs"
              >
                ✕ Đóng
              </button>
            </div>
            <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3.5 text-sm font-bold text-slate-800 mb-3">
              {mascotSay}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => speakGuidance(mascotSay, true)}
                className="btn-3d px-4 py-1.5 bg-sky-600 text-white text-xs"
              >
                🔊 Đọc lại
              </button>
              <button
                onClick={() => setGuideModalOpen(false)}
                className="btn-3d px-4 py-1.5 bg-emerald-600 text-white text-xs"
              >
                Tớ hiểu rồi!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM EXIT WHILE SIMULATION IS RUNNING */}
      {pendingExitScreen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border-4 border-amber-300 rounded-3xl max-w-md w-full p-5 shadow-2xl">
            <h3 className="font-display font-extrabold text-lg text-amber-800 m-0 mb-2">
              ⏸ Thí nghiệm đang chạy!
            </h3>
            <p className="text-sm font-semibold text-slate-600 mb-4">
              Tớ vừa tạm dừng thí nghiệm cho cậu đấy. Cậu muốn ở lại quan sát tiếp hay thoát ra màn hình khác?
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setPendingExitScreen(null)}
                className="btn-3d px-4 py-1.5 bg-emerald-600 text-white text-xs"
              >
                Ở lại quan sát tiếp
              </button>
              <button
                onClick={() => performNavigate(pendingExitScreen)}
                className="btn-3d px-4 py-1.5 bg-slate-100 border border-slate-300 text-slate-700 text-xs"
              >
                Thoát ra
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3-LEVEL PROGRESSIVE HELP MODAL */}
      {helpOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border-4 border-sky-300 rounded-3xl max-w-lg w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-extrabold text-xl text-sky-800 m-0">
                💧 Tớ có gợi ý cho cậu nè!
              </h3>
              <button
                onClick={() => setHelpOpen(false)}
                className="btn-3d px-3 py-1 bg-slate-100 border border-slate-300 text-xs"
              >
                ✕ Đóng
              </button>
            </div>

            <div className="text-xs font-extrabold text-sky-600 mb-1.5">
              {hintLevel === 1
                ? 'Mức 1 / 3: Gợi ý quan sát'
                : hintLevel === 2
                  ? 'Mức 2 / 3: Câu hỏi dẫn dắt'
                  : 'Mức 3 / 3: Gợi ý rõ hơn'}
            </div>
            <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3.5 font-bold text-sm text-slate-800 mb-4">
              {currentHints[hintLevel - 1]}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex gap-1.5">
                {[1, 2, 3].map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setHintLevel(lvl)}
                    className={`btn-3d px-3 py-1 text-xs border ${
                      hintLevel === lvl
                        ? 'bg-sky-600 text-white border-sky-700'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    Gợi ý {lvl}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setHintLevel((l) => (l < 3 ? l + 1 : 1))}
                className="btn-3d px-4 py-1.5 bg-sky-600 text-white text-xs"
              >
                Gợi ý tiếp theo ❯
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET CONFIRMATION MODAL */}
      {resetOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border-4 border-orange-300 rounded-3xl max-w-md w-full p-5 shadow-2xl">
            <h3 className="font-display font-extrabold text-lg text-red-700 m-0 mb-2">
              🔄 Đặt lại toàn bộ tiến trình?
            </h3>
            <p className="text-sm font-semibold text-slate-600 mb-4">
              Hành động này sẽ xóa các mảnh ghép, huy hiệu và điểm hiện tại để cậu bắt đầu lại cuộc phiêu lưu từ đầu.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setResetOpen(false)}
                className="btn-3d px-4 py-1.5 bg-slate-100 border border-slate-300 text-xs"
              >
                Hủy bỏ
              </button>
              <button
                onClick={confirmFullReset}
                className="btn-3d px-4 py-1.5 bg-orange-500 text-white text-xs"
              >
                Đồng ý đặt lại
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
