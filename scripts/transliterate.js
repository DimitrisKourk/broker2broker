// Greek → Latin per ELOT 743 (ISO 843), shared by the location and neighbourhood builds. Accents are dropped;
// a diaeresis splits a digraph ("Παϊπέτη" → "Paipeti"); μπ/ντ/γκ are b/d/g at the start of a word and
// mp/nt/gk elsewhere ("Αμπελόκηποι" → "Ampelokipoi")
const LETTERS = {α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm',
    ν: 'n', ξ: 'x', ο: 'o', π: 'p', ρ: 'r', σ: 's', ς: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o'};
// αυ/ευ/ηυ are av/ev/iv before a vowel or voiced consonant, af/ef/if otherwise
const VOICED = new Set([...'αεηιουωβγδζλμνρ']);
const STOPS = {μπ: ['b', 'mp'], ντ: ['d', 'nt'], γκ: ['g', 'gk']};

export function transliterate(name) {
    return name.split(/(\s+|-)/).map(word => {
        const letters = [...word.normalize('NFD').replace(/́/g, '')].reduce((acc, c) => {
            if (c === '̈') acc.at(-1).diaeresis = true;
            else acc.push({c: c.toLowerCase(), upper: c !== c.toLowerCase(), diaeresis: false});
            return acc;
        }, []);
        if (!letters.some(l => LETTERS[l.c])) return word;
        const greek = i => LETTERS[letters[i]?.c] !== undefined;
        let out = '';
        for (let i = 0; i < letters.length; i++) {
            const {c, upper} = letters[i], next = letters[i + 1];
            const pair = next && !next.diaeresis ? c + next.c : '';
            let latin, take = 1;
            if (pair === 'ου') [latin, take] = ['ou', 2];
            else if (['αυ', 'ευ', 'ηυ'].includes(pair)) {
                [latin, take] = [LETTERS[c] + (VOICED.has(letters[i + 2]?.c) ? 'v' : 'f'), 2];
            } else if (STOPS[pair]) [latin, take] = [STOPS[pair][greek(i - 1) ? 1 : 0], 2];
            else if (c === 'γ' && 'γξχ'.includes(next?.c)) latin = 'n';
            else latin = LETTERS[c] ?? c;
            out += upper ? latin[0].toUpperCase() + latin.slice(1) : latin;
            i += take - 1;
        }
        // all-caps words (ΠΟΣΥΠΑΤΕ) stay all caps
        return letters.length > 1 && letters.every((l, i) => !greek(i) || l.upper) ? out.toUpperCase() : out;
    }).join('');
}
