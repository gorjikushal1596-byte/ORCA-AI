# ORCA AI — Plain-Language Brief

**What does ORCA stand for?**  
**O**cean **R**easoning with **C**ollaborative **A**gents (Problem Statement **SIH26176**, CodeSpark India 2027 at KBN College).

## The Problem (In Plain English)
Before heading out to sea, a fisherman has to check **4–5 different places**: weather apps for wind and waves, satellite maps for warm water and fish-rich zones, GPS charts for restricted maritime borders, and personal intuition about whether their boat can handle the sea. Missing one piece can mean wasted fuel, an empty catch, accidentally crossing an international border, or risking lives in rough weather.

## Our Solution: ORCA AI
Think of ORCA AI as a **smart marine co-pilot** with a team of **6 specialized digital experts** behind one simple chat screen. A fisherman simply asks:
> *"Is it safe to go fishing tomorrow morning? Where is the nearest potential fishing zone?"*

Instead of a single chatbot guessing the answer, 6 focused agents work together:
1. **Planner (The Coordinator):** Understands the question, boat type, location, and language.
2. **Weather Expert:** Checks live wave height, wind speed, and swell period.
3. **Ocean Expert:** Finds the best fishing zones using water temperature and chlorophyll patterns.
4. **Navigator (Math-Only, Zero Guessing):** Calculates exact distance in nautical miles, direction, and distance to restricted zones (IMBL, EEZ, MPAs).
5. **Safety Judge:** Combines rules + machine learning to give a clear safety rating (`LOW`, `MODERATE`, `HIGH`, or `DO_NOT_VENTURE`) based on the **size of the boat**.
6. **Advisor:** Explains the final decision in simple words with sources and timestamps.

## Before vs. After
- **Before:** 5 disconnected apps, hard-to-read technical charts, one-size-fits-all warnings.
- **After:** One conversational answer + interactive map + **vessel-specific safety rating** + live proof of how each expert checked the data.

## Quick Glossary
- **PFZ (Potential Fishing Zone):** Area in the ocean where fish are most likely to gather (often where warm and cool waters meet and plankton/chlorophyll is high).
- **SST (Sea Surface Temperature):** Temperature of the top layer of ocean water measured by satellites.
- **IMBL / EEZ / MPA:** Maritime boundaries and protected zones boats must avoid crossing.
- **Agent Reasoning Trace:** A transparent step-by-step log showing what each of the 6 agents fetched and calculated.
