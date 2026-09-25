export const PART_IDS = ['tank','ppu','chamber','grids','neutralizer'];
export const DEFAULT_STATE = Object.freeze({powerKw:1,exhaustKms:30,efficiency:0.6,exploded:false,flow:true,playing:true,selected:'chamber'});
export const RANGES = Object.freeze({powerKw:[.2,5],exhaustKms:[10,60],efficiency:[.2,.8]});
export function normalizeState(input={}) {
  const s={...DEFAULT_STATE};
  if(!input || typeof input!=='object') return s;
  for(const [key,[min,max]] of Object.entries(RANGES)) if(typeof input[key]==='number' && Number.isFinite(input[key])) s[key]=Math.max(min,Math.min(max,input[key]));
  for(const key of ['exploded','flow','playing']) if(typeof input[key]==='boolean') s[key]=input[key];
  if(PART_IDS.includes(input.selected)) s.selected=input.selected;
  return s;
}
export function calculate(input) {
  const s=normalizeState(input), p=s.powerKw*1000, v=s.exhaustKms*1000;
  const usefulPowerW=p*s.efficiency, thrustN=2*usefulPowerW/v, massFlowKgS=2*usefulPowerW/v**2;
  // Ideal singly charged xenon: electrical potential supplies directed kinetic energy.
  // Xenon mean atomic mass 131.293 u; exact elementary charge. This is an ideal
  // accelerating potential, not a prediction of a real grid power supply.
  const xenonIonMassKg=131.293*1.66053906660e-27, elementaryChargeC=1.602176634e-19;
  const gridVoltageV=xenonIonMassKg*v**2/(2*elementaryChargeC);
  const beamCurrentA=massFlowKgS*elementaryChargeC/xenonIonMassKg;
  return {gridVoltageV,beamCurrentA,usefulPowerW,lossW:p-usefulPowerW,thrustMN:thrustN*1000,massFlowMgS:massFlowKgS*1e6,impulseNs:100,propellantG:100/v*1000,burnSeconds:100/thrustN};
}
