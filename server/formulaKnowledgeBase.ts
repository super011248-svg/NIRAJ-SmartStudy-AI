/**
 * Compact Authoritative Class 11–12 PCM Formula & Revision Knowledge Base
 * Stored in the backend so Ask AI, Live Voice/Video AI, Quiz & Scan Solver
 * always use accurate, textbook-verified formulas saved by the user.
 */
export const CLASS_11_12_FORMULA_KB = `=== SAVED CLASS 11–12 VERIFIED FORMULA & REVISION SHEETS (PHYSICS, CHEMISTRY, MATHS) ===

[PHYSICS]
- Ch 1 Electric Charges & Fields: F=(1/4πε₀)(q₁q₂/r²), k=9×10⁹, ε₀=8.854×10⁻¹² C²/Nm², E=F/q₀, E=(1/4πε₀)(q/r²), Φ=E·A=EAcosθ, Gauss: ∮E·dA=q_encl/ε₀, q=±ne (e=1.6×10⁻¹⁹C).
- Ch 2 Potential & Capacitance: V=W/q₀, V=(1/4πε₀)(q/r), E=−dV/dr (uniform E=V/d), C=Q/V, parallel-plate C=ε₀A/d, with dielectric C'=KC=Kε₀A/d, energy U=½CV²=½QV=Q²/(2C).
- Ch 3 Current Electricity: I=dQ/dt=Q/t, Ohm V=IR, R=ρL/A, R_t=R₀[1+α(t−t₀)], EMF ε=W/q, terminal V=ε−Ir, series R_s=ΣR, parallel 1/R_p=Σ(1/R), KCL ΣI_in=ΣI_out (charge conservation), KVL ΣV_rises=ΣV_drops (energy conservation), P=VI=I²R=V²/R.
- Ch 4 Moving Charges & Magnetism: F=q(v×B)=qvBsinθ, Biot-Savart dB=(μ₀/4π)(Idl×r̂)/r², μ₀=4π×10⁻⁷ Tm/A, straight wire B=μ₀I/(2πr), circular loop B=μ₀NI/(2R), solenoid B=μ₀nI, Ampere ∮B·dl=μ₀I_enc.
- Ch 5 Magnetism & Matter: μ=IA, χ=M/H, μ_r=1+χ, B=μ₀(H+M)=μH. Diamagnetic (χ<0, Bi/Cu/H₂O), Paramagnetic (χ>0 small, Al/O₂/Pt), Ferromagnetic (χ>>1, Fe/Co/Ni, hysteresis B_r & H_c), Antiferro (net M=0, MnO/NiO), Ferri (net M≠0, Fe₃O₄).
- Electricity 10 Quick Formulas: V=IR, P=VI=I²R=V²/R, E=P×t (1 kWh=3.6×10⁶ J), I=Q/t, R=ρL/A, AC P=VIcosφ, f=1/T (India: 50Hz, 220V RMS), Transformer V₁/V₂=N₁/N₂.

[CHEMISTRY]
- Class 11 Ch 1 Mole Concept: 1 mol=6.022×10²³ particles (N_A), n=Mass/M=N/N_A=V(L)/22.4 at STP (273K,1atm), PV=nRT (R=0.0821 L·atm/K·mol = 8.314 J/K·mol), F=96485 C/mol, Molecular Formula=(Empirical)_n, %purity=(actual/theoretical)×100.
- Class 12 Ch 1 Solutions: 9 types of solutions. M=n/V(L), m=n/W(kg solvent, temp independent), X_A=n_A/(n_A+n_B), ppm=(w_solute/w_solution)×10⁶, Henry p=K_H·x, Raoult P_A=P_A°X_A, P_total=P_A+P_B. Ideal: ΔH_mix=0, ΔV_mix=0 (benzene+toluene). Non-ideal +ve (A–B < A–A,B–B), −ve (A–B > A–A,B–B, acetone+chloroform). Colligative: RLVP (p°−p)/p°=X_B, ΔT_b=K_b·m, ΔT_f=K_f·m, π=CRT (with Van't Hoff: π=iCRT), M₂=(K·w₂·1000)/(ΔT·w₁). Van't Hoff factor i = Observed colligative/Normal colligative = Normal molar mass/Observed molar mass; Dissociation i=1+(n−1)α (>1); Association i=1−(1−1/n)α (<1). Osmosis: Hypertonic (water leaves cell), Hypotonic (water enters cell), Isotonic (equal π).

[MATHEMATICS]
- Ch 1 Relations & Functions: total relations 2^(mn), functions n^m; Reflexive/Symmetric/Transitive = Equivalence; Bijective (one-one + onto) ⇒ invertible.
- Ch 2 Inverse Trig Principal Branches: sin⁻¹[−π/2,π/2], cos⁻¹[0,π], tan⁻¹(−π/2,π/2), cot⁻¹(0,π). sin⁻¹x+cos⁻¹x=π/2, tan⁻¹x+cot⁻¹x=π/2, cos⁻¹(−x)=π−cos⁻¹x, cot⁻¹(−x)=π−cot⁻¹x, sin⁻¹(−x)=−sin⁻¹x.
- Ch 3 Matrices: A_(m×n)·B_(n×p)=C_(m×p), (AB)ᵀ=BᵀAᵀ, 2×2 A⁻¹=[1/(ad−bc)][[d,−b],[−c,a]], Symmetric Aᵀ=A, Skew Aᵀ=−A.
- Ch 4 Determinants: A_ij=(−1)^(i+j)M_ij, Adj(A)=[A_ij]ᵀ, A⁻¹=Adj(A)/|A| (|A|≠0), |kA|=kⁿ|A|, |AB|=|A||B|, Cramer x=D_x/D, y=D_y/D, z=D_z/D.
- Calculus (17 Pairs & Integration): d/dx(sin x)=cos x, d/dx(cos x)=−sin x, d/dx(tan x)=sec²x, d/dx(sin⁻¹x)=1/√(1−x²), d/dx(tan⁻¹x)=1/(1+x²), d/dx(sec⁻¹x)=1/(|x|√(x²−1)), ∫xⁿdx=x^(n+1)/(n+1)+C, ∫(1/x)dx=ln|x|+C, ∫aˣdx=aˣ/lna+C, ∫tan x dx=ln|sec x|+C, ∫sec x dx=ln|sec x+tan x|+C, ∫dx/(x²+a²)=(1/a)tan⁻¹(x/a)+C, ∫dx/√(a²−x²)=sin⁻¹(x/a)+C, ∫ln x dx=xlnx−x+C, Parts ∫uv=u∫v−∫(u'∫v), King ∫₀ᵃf(x)=∫₀ᵃf(a−x).
- Trigonometry & Basic Maths: ASTC signs, sin(A±B)=sinAcosB±cosAsinB, cos(A±B)=cosAcosB∓sinAsinB, sin2θ=2sinθcosθ, cos2θ=1−2sin²θ=2cos²θ−1, sin3θ=3sinθ−4sin³θ, cos3θ=4cos³θ−3cosθ. Logs: log(ab)=loga+logb, log(a/b)=loga−logb, log(aⁿ)=nloga, pH=−log[H⁺], pH+pOH=14. Graphs: y=mx+c (line), y=ax²+bx+c (parabola), y=1/x (hyperbola).
=== END SAVED FORMULA & REVISION SHEETS ===`;

export function shouldIncludeFormulaKb(query: string): boolean {
  const q = String(query || '').trim();
  if (!q) return false;
  return /\b(formula|sutra|derivation|coulomb|gauss|capacitance|capacitor|ohm|kirchhoff|kcl|kvl|resistiv|biot[\s-]*savart|ampere|solenoid|lorentz|diamagnetic|paramagnetic|ferromagnetic|hysteresis|mole\s*concept|avogadro|molarity|molality|mole\s*fraction|henry|raoult|colligative|van.?t\s*hoff|osmotic|osmosis|hypertonic|hypotonic|isotonic|matrix|matrices|determinant|adjoint|cramer|inverse\s*trig|principal\s*value|derivative|integral|integration|trigonometr|sin|cos|tan|logarithm|ph\b|poh\b|transformer|power\s*factor|kwh)\b|(सूत्र|संधारित्र|धारिता|विभव|ओम|प्रतिरोध|धारा\s*विद्युत|किरचॉफ|गॉस|कूलॉम|चुंबकत्व|मोल|विलयन|राउल्ट|हेनरी|मोलरता|मोललता|परासरण|आव्यूह|सारणिक|समाकलन|अवकलन|त्रिकोणमिति|लघुगणक|संबंध\s*एवं\s*फलन|प्रतिलोम)/i.test(
    q
  );
}
