#![no_main]

use std::collections::BTreeMap;

use libfuzzer_sys::fuzz_target;
use stella_fuzzy_search_core::entity::lexicon::Lexicon;
use stella_fuzzy_search_core::entity::{BudgetBasis, Cost, EditBudget};
use stella_fuzzy_search_core::{Metric, distance};

const MAX_WORDS: usize = 24;
const MAX_CHARS: usize = 32;

fn bounded(text: &str) -> String {
  text.chars().take(MAX_CHARS).collect()
}

fuzz_target!(|data: &[u8]| {
  // Invalid bytes are dropped so that every input exercises the lexicon.
  let input = data
    .utf8_chunks()
    .map(|chunk| chunk.valid())
    .collect::<String>();
  let mut lines = input.lines();
  let query = bounded(lines.next().unwrap_or_default());
  let mut tokens = Vec::new();
  for line in lines.take(MAX_WORDS) {
    let word = bounded(line);
    if !tokens.contains(&word) {
      tokens.push(word);
    }
  }

  let Ok(lexicon) = Lexicon::new(&tokens) else {
    return;
  };
  let budget = EditBudget {
    by_length: vec![2; MAX_CHARS.saturating_add(1)],
    basis: BudgetBasis::Shorter,
  };
  let mut cost = Cost::default();
  let result = lexicon.lookup(&query, &budget, &mut cost, u64::MAX);
  assert!(result.is_ok(), "a bounded lexicon and budget are valid");
  let Ok(result) = result else {
    return;
  };
  assert!(!result.exhausted, "an unlimited lookup completes");

  let query_len = query.chars().count();
  let expected_distances = (0_u32..)
    .zip(&tokens)
    .filter_map(|(id, token)| {
      let token_len = token.chars().count();
      let allowed = u32::from(budget.for_length(query_len.min(token_len)));
      let distance = distance(&query, token, Metric::DamerauLevenshtein);
      (distance <= allowed).then_some((id, distance))
    })
    .collect::<BTreeMap<_, _>>();
  let actual_distances = result
    .matches
    .iter()
    .map(|matched| (matched.id, u32::from(matched.distance)))
    .collect::<BTreeMap<_, _>>();
  assert_eq!(
    actual_distances, expected_distances,
    "lookup agrees with the distance function"
  );

  let mut saw_fuzzy = false;
  let mut previous_bigram = f64::INFINITY;
  let mut previous_id = 0;
  for matched in &result.matches {
    if matched.distance == 0 {
      assert!(!saw_fuzzy, "exact result follows a fuzzy result");
    } else {
      saw_fuzzy = true;
      let order = previous_bigram
        .total_cmp(&matched.bigram_similarity)
        .then(matched.id.cmp(&previous_id));
      assert!(
        order.is_ge(),
        "fuzzy results descend by similarity, then ascend by id"
      );
      previous_bigram = matched.bigram_similarity;
      previous_id = matched.id;
    }
  }
});
