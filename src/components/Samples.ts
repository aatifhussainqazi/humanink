export interface SamplePreset {
  id: string;
  label: string;
  text: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'physics',
    label: 'Physics Essay',
    text: `Why Nothing in the Universe Is Really Standing Still

For more than two thousand years, everyday experience sold us a convincing lie: objects naturally want to sit still. Push a wooden cart down a dirt road, take your hands off, and it grinds to a halt. Watching things slow down everywhere around him, Aristotle decided rest is the natural state of matter, while movement requires a constant push. Furthermore, it is worth noting that this intuitive idea plays a crucial role in how people conceptualize motion in today's fast-paced world. Consequently, we must delve into the intricate tapestry of physics to utilize modern mechanics — and understand why motion is actually the baseline.`,
  },
  {
    id: 'blog',
    label: 'Tech Blog Post',
    text: `In today's ever-evolving digital landscape, leveraging artificial intelligence is paramount for organizations seeking to streamline their workflows. Moreover, it is important to note that automation is a double-edged sword: it can bolster productivity while simultaneously raising nuanced ethical questions. By utilizing comprehensive strategies and fostering a culture of meticulous oversight, teams can mitigate potential risks and pave the way for seamless innovation.`,
  },
  {
    id: 'email',
    label: 'Formal Email',
    text: `In order to facilitate a smooth onboarding experience, it is worth noting that our team has conducted an analysis of your current workflow. Due to the fact that we are operating in a fast-paced environment, we cannot afford delays — we must take into consideration every milestone prior to launch. Consequently, let us schedule a brief call at this point in time so we can make a decision together.`,
  },
];
