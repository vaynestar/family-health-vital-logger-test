import React from 'react';
import { MonitorPicture, Screen } from './ui.jsx';

const STEPS = [
  '坐好，用血压计量血压。',
  '按蓝色的大按钮，看着血压计念，比如：“高压135，低压85，心率72”。念完按红色按钮。',
  '看看数字对不对。对，就按“对，存起来”。'
];

export default function MachineGuideModal({ onBack }) {
  return (
    <Screen
      title="怎么用"
      onBack={onBack}
      footer={<button type="button" onClick={onBack} className="btn btn-main">知道了，去记血压</button>}
    >
      <ol className="space-y-4">
        {STEPS.map((step, i) => (
          <li key={step} className="flex gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-plate text-xl font-bold text-white">
              {i + 1}
            </span>
            <span className="pt-1.5 text-lg">{step}</span>
          </li>
        ))}
      </ol>

      <h2 className="mb-3 mt-9 text-xl font-bold">血压计上的三个数</h2>
      <MonitorPicture />

      <h2 className="mb-1 mt-9 text-xl font-bold">想量两三次？</h2>
      <p className="text-lg">
        每次中间歇一两分钟。念完第一次，按“先不存，再量一次”。全部量完，可以选“平均数”存起来。
      </p>

      <h2 className="mb-1 mt-9 text-xl font-bold">还可以这样念</h2>
      <p className="text-lg">“第一个135，第二个85，第三个72”</p>
      <p className="text-lg">“上面135，中间85，下面72”</p>
    </Screen>
  );
}
