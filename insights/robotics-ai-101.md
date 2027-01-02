---
title: Robotics + AI 101: how AI robots work and where to begin
slug: robotics-ai-101
topic: Robotics and physical AI
order: 1
tldr: A modern AI robot is three layers: a reasoning model that plans, an action model that turns what the robot sees into movement, and control software that runs the motors safely. You can start learning all three for free, with a short course, a simulator that runs on an ordinary laptop and a robot reasoning model you can test on photos. Wait to buy hardware until the simulator stops being enough, and then a small arm costs about $230 to $300.
description: A beginner's guide to robotics and AI: how reasoning models, vision-language-action models and motor control fit together, what carries over from building AI agents, a five-step learning path with real costs (Hugging Face robotics course, MuJoCo, NVIDIA Isaac Sim, Gemini Robotics-ER, the SO-101 arm), and the safety rules that change when AI can move things.
dateModified: 2027-01-02
timeSpent: This is a learning guide, not a build. The free steps fit in a few evenings; building an arm and training it is a multi-weekend project
timeBasis: estimate
platforms: Platform Agnostic
techStack: Python, Hugging Face LeRobot, MuJoCo, NVIDIA Isaac Sim, Gemini Robotics-ER, SmolVLA, SO-101 robot arm
runningCost: $0 for the course, the simulator and small tests of a reasoning model. About $230 to $300 for a small pair of robot arms, before shipping, if you go that far
skillLevel: Beginner in robotics. Basic Python is needed from the first step; linear algebra and calculus help later
takeawayPrompt: Act as my robotics tutor and build me a learning plan that starts in simulation, not with hardware. First ask me about my Python level, my math background, the computer I have, my budget and the hours I can give each week. Then lay out five stages: the basics, a physics simulator, testing a robot reasoning model on photos, a small robot arm, and training a model on my own demonstrations. For each stage give me one small project, what it costs, how I'll know I'm ready to move on, and the most common mistake. Check current prices and hardware requirements on the official pages, and tell me which ones you couldn't verify. Include the safety rules I should follow before anything physical moves.
---

## What is the short version?

Start with free software, and buy a robot last. This order lets you find out cheaply whether you enjoy it:

| Step | What you do | Cost | What you need |
|---|---|---|---|
| 1. Learn the basics | [Hugging Face Robotics Course](https://huggingface.co/learn/robotics-course/en/unit0/1) | Free | Basic Python |
| 2. Move a robot in simulation | [MuJoCo](https://github.com/google-deepmind/mujoco) | Free | An ordinary laptop or a browser |
| 3. Test a robot's "brain" on photos | [Gemini Robotics-ER](https://ai.google.dev/gemini-api/docs/robotics-overview) | Free tier, then pay per use | A Google API key and some photos |
| 4. Build or buy a small arm | [SO-101](https://github.com/TheRobotStudio/SO-ARM100) | About $230 to $300 for a pair | A table, clamps and patience |
| 5. Teach it a task | [LeRobot](https://huggingface.co/docs/lerobot/smolvla) with a small model | Free software, plus GPU time | About 50 recorded demonstrations |

## How does an AI robot work?

It helps to picture three layers, each with a different job:

| Layer | Its job | Example |
|---|---|---|
| Reasoning | Understands the scene and the request, and plans the steps | "The cup is behind the box, so move the box first" |
| Action | Turns camera images and an instruction into movements | Reach, close the gripper, lift |
| Control | Runs the motors many times a second and enforces limits | Hold this joint at 40 degrees, and stop if the force is too high |

**Reasoning models** are close relatives of the chat models people already use. Google's Gemini Robotics-ER takes text, images, video and audio and returns text, such as the coordinates of an object or a list of steps. It doesn't drive motors itself: something else has to carry out the plan.

**Action models** are the newer part. Most are called vision-language-action models, or VLAs, because they take in images and an instruction and put out movements. Several are [open for anyone to download](https://voxel51.com/blog/vla-models-compared), from Hugging Face's SmolVLA, at 450 million parameters, to Physical Intelligence's π0.5 and NVIDIA's GR00T, at around 3 billion.

**Control** is classical robotics, and it's decades old. It's math and physics rather than AI, and it's the part that keeps the arm from hitting the table.

Not every robot has all three. [About 5 million industrial robots](https://ifr.org/ifr-press-releases/news/five-million-robots-now-operate-in-factories-globally) work in factories, and many of them repeat programmed movements with no AI model at all. AI matters when the objects, the layout or the instructions keep changing.

## What carries over from building AI agents?

About half of it. A robot is an agent whose tools move things:

| Carries over | New |
|---|---|
| Writing test questions and [judging results with statistics](/insights/ai-agent-evaluation-statistics/) | Physics: weight, friction, balance and force |
| Giving the model [a fixed set of tools](/insights/permission-aware-internal-ai-agent-teams/#why-fixed-tools-instead-of-letting-the-ai-write-sql) instead of free rein | Geometry: where the hand is and how each joint gets it there |
| Limits enforced in code, not in the prompt | Sensors that are noisy, late or blocked |
| Human approval for risky actions | Training on demonstrations instead of writing prompts |
| [Cost caps and a way to switch it off](/insights/what-to-consider-before-building-an-ai-agent/#how-do-you-keep-the-agent-s-cost-under-control) | Mistakes you can't undo |

The last row is the biggest change. A wrong answer in a chat window can be corrected. A dropped glass can't.

## Step 1: what should you learn first?

The [Hugging Face Robotics Course](https://huggingface.co/learn/robotics-course/en/unit0/1) is free, needs no robot and asks only for basic Python. Each unit takes about 30 to 45 minutes. It isn't finished: the units on getting started and classical robotics are out, while reinforcement learning, imitation learning and foundation models are still listed as coming soon. That makes it an evening or two, and a good test of whether the subject holds your interest.

For the math underneath, [Modern Robotics](https://hades.mech.northwestern.edu/index.php/Modern_Robotics) by Kevin Lynch and Frank Park is a full university textbook with a free PDF, video lectures and code. It expects first-year physics, linear algebra, calculus and some programming. Use it as a reference when something in the course doesn't make sense, not as a book to finish first.

## Step 2: how do you practice without a robot?

In a physics simulator. Crashes are free, and you can run the same test a thousand times.

| | MuJoCo | NVIDIA Isaac Sim |
|---|---|---|
| Best for | Learning, and how arms and legs move | Realistic scenes, cameras and large-scale training |
| Computer | Windows, Mac or Linux. Basic scenes need no graphics card | At least an [RTX 4080 with 16 GB of video memory, and 32 GB of RAM](https://docs.isaacsim.omniverse.nvidia.com/latest/installation/requirements.html), on Windows or Linux |
| Price | Free and open source | [Free for learning and internal development](https://docs.isaacsim.omniverse.nvidia.com/latest/common/license-faq.html). Delivering it to others as part of a product or service can need a paid license |
| Start with | The notebooks linked from [its GitHub page](https://github.com/google-deepmind/mujoco), which run in a browser | Later, if a project needs it |

Begin with MuJoCo. After `pip install mujoco`, this complete program drops a 1 kg box from a meter up and reports where it lands:

```
import mujoco
scene = """<mujoco><worldbody>
  <geom type="plane" size="1 1 .1"/>
  <body pos="0 0 1"><freejoint/><geom type="box" size=".1 .1 .1" mass="1"/></body>
</worldbody></mujoco>"""
model = mujoco.MjModel.from_xml_string(scene)
data = mujoco.MjData(model)
while data.time < 2:
    mujoco.mj_step(model, data)
print("Box height after 2 seconds:", round(data.qpos[2], 3), "m")
```

It prints 0.1 m, which is right: the box is 20 cm tall, so its center rests 10 cm above the floor. Tested on a computer with no graphics card, it finished in under a second.

**Simulation has a limit.** Real motors lag, real surfaces slip and real light changes, so a skill that works in a simulator often fails on the robot. The field calls this the sim-to-real gap. NVIDIA has [a course on closing it](https://docs.nvidia.com/learning/physical-ai/sim-to-real-so-101/latest/04-lerobot.html) that uses the same small arm as step 4.

## Step 3: how do you test a robot's brain without a robot?

Give it photos. Gemini Robotics-ER is available through an API, so you can send a picture of a cluttered table and ask it to point to the mug, list the steps to clear the table, or say what could go wrong. If you've tested a chat agent, this will feel familiar.

- **Cost.** There's a free tier, and Google may use what you send on it to improve its products, so don't send private photos. The [paid price](https://aistudio.google.com/docs/pricing) is $2 per million tokens in and $10 per million out. At an assumed 1,500 tokens in and 1,000 out per question, 100 photo questions cost about $1.30.
- **Status.** It's a preview model, and Google has already shut down the version before it. Expect to switch again.
- **A good first project.** Take 20 photos, write down the right answer for each one *before* asking, and score the model. Include a few requests it should refuse or question, such as moving a full glass over a laptop.

## Step 4: which robot should you buy first?

A small desktop arm, not a humanoid. The common starter is the SO-101, an open design that works with Hugging Face's LeRobot software. It usually comes as a pair: you move the *leader* arm by hand, and the *follower* copies it. That's how you record demonstrations.

| Option | Price | What to know |
|---|---|---|
| Buy the parts yourself | [About $230 for the pair](https://github.com/TheRobotStudio/SO-ARM100) | You also need the 3D-printed parts, which that total doesn't price |
| Buy it assembled | [$299 for the pair, with a camera](https://www.seeedstudio.com/SO-101-Assembled-Kit-Pro-p-6691.html) | Shipping and import duties are extra |

For the $70 or so difference, assembled is the better first purchase unless building it is the part you're looking forward to. Kits sell out, so check more than one of the sellers listed on the project's page.

## Step 5: how do you teach a robot a task?

You show it. You guide the leader arm through the task, the software records the cameras and joint positions, and a model learns to copy you. This is called imitation learning.

[LeRobot's guide for SmolVLA](https://huggingface.co/docs/lerobot/smolvla) recommends about 50 recordings as a starting point, and says 25 weren't enough in a similar test. Training takes around four hours on a data center GPU (an NVIDIA A100), and there's a notebook for people who don't have one.

Keep the first task small: pick up one object and put it in one box. Then move the object, change the lighting and try again. That second test shows whether the robot learned the task or memorized the scene.

## What can AI robots still not do reliably?

Work anywhere, first time, unsupervised. The teams building the models say so. Physical Intelligence tested π0.5 by having it clean up in homes it had never seen, which is a real advance, and still wrote that it is ["far from perfect" and "often makes mistakes"](https://www.pi.website/blog/pi05), both in its plans and its movements.

Read demo videos with that in mind, and ask:

- Was the robot in a place it had never seen, or the room it was trained in?
- How many tries did it take, and were the failures shown?
- Was a person controlling it remotely?
- Is the video sped up?

## What changes about safety when AI can move things?

The safety can't depend on the model. Three habits matter from the first day:

1. **Put the limits below the AI.** Speed, force and reach limits belong in the control layer, where the model can't change them. This is the same rule as enforcing an agent's permissions in the data layer instead of the prompt.
2. **Keep a physical way to stop it.** Know how to cut the power, and keep hands, hair and pets out of reach while it runs. Even a small arm can pinch.
3. **Test judgment, not only skill.** A robot can do a task perfectly and still do the wrong thing.

The third habit has its own research. [ASIMOV-2.0](https://arxiv.org/html/2509.21651v2), a public benchmark from Google DeepMind researchers, asks models to spot injury risks and respect physical limits, such as how much a gripper can lift. Models scored lower on images and video than on text. When asked to point to objects that were safe to handle under a given rule, every model broke the rule more than 30% of the time. A model that can describe a hazard in words may still miss it in a picture.

For workplaces, formal rules apply. [ISO 10218](https://www.iso.org/standard/73933.html) covers industrial robots. The standard meant for robots that balance, including humanoids, [is still a draft](https://www.iso.org/standard/91469.html). A hobby arm on a desk is a learning project, and putting a robot near employees needs a qualified safety assessment.

## What mistakes should beginners avoid?

- **Buying hardware first.** An arm in a box teaches nothing, and the simulator will show you whether you want one.
- **Starting with a humanoid.** Balance is one of the hardest problems in the field. A fixed arm lets you skip it.
- **Starting with the heaviest simulator.** Isaac Sim is excellent, but don't buy a graphics card to find out whether you like robotics.
- **Skipping the boring layer.** Many failures that look like bad AI are calibration, a loose cable or a camera that moved.
- **Trusting one good run.** Ten tries with the object in ten places says far more than one good video.

## Frequently asked questions

### Can I learn robotics without buying a robot?

Yes. A free course, a free simulator such as MuJoCo and a robot reasoning model you test on photos cover the basics. You need hardware only when you want to work on real sensors, real friction and your own demonstrations.

### Do I need to know Python to learn robotics?

Yes, at a basic level. Most beginner courses, simulators and robot learning tools use it. Variables, functions and loops are enough to begin.

### How much does it cost to get started with AI robotics?

Nothing for the course and the simulator, and a robot reasoning model has a free tier. A pair of small SO-101 arms costs about $230 in parts, plus 3D printing, or about $300 assembled, before shipping and duties.

### What is a vision-language-action model?

An AI model that takes camera images and a written instruction and puts out robot movements. Examples are SmolVLA, π0.5 and GR00T. It differs from a reasoning model, which plans in text and leaves the movement to something else.

### What is physical AI?

A common name for AI that senses and acts in the real world, such as robots, drones and self-driving vehicles, as opposed to AI that only produces text, images or code.

### Is robotics very different from building AI agents?

About half of it is. Testing, tool limits, human approval and cost control carry over. Physics, geometry, sensors and training on demonstrations are new, and mistakes are harder to undo.

### Does the ROI calculator on this site cover robotics?

No. [The AI Agent ROI Calculator](/tools/ai-agent-roi-calculator/) covers software agents. Robotics adds hardware, installation, maintenance and safety costs that it doesn't model.
