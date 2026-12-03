// ADT-only companion feasibility codec. Unsupported keys fail closed.
mod trait_persistence_probe {
    use super::*;
    use hir_def::AdtId;
    use serde::{Deserialize, Deserializer, Serialize, Serializer};
    type Bucket = (
        Vec<(AdtId, Box<[ImplId]>, Box<[BuiltinDeriveImplId]>)>,
        Box<[ImplId]>,
    );
    impl Serialize for TraitImpls {
        fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
            let mut traits = Vec::<(TraitId, Bucket)>::new();
            for (trait_id, data) in &self.map {
                let mut entries = Vec::new();
                for (key, (impls, derives)) in &data.non_blanket_impls {
                    match key {
                        SimplifiedType::Adt(SolverDefId::AdtId(id)) => {
                            entries.push((*id, impls.clone(), derives.clone()))
                        }
                        _ => {
                            return Err(serde::ser::Error::custom(
                                "trait index prototype supports only ADT keys",
                            ));
                        }
                    }
                }
                traits.push((*trait_id, (entries, data.blanket_impls.clone())));
            }
            traits.serialize(serializer)
        }
    }
    impl<'de> Deserialize<'de> for TraitImpls {
        fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
            let entries = Vec::<(TraitId, Bucket)>::deserialize(deserializer)?;
            let mut map = FxHashMap::default();
            for (trait_id, (entries, blanket_impls)) in entries {
                let mut non_blanket_impls = FxHashMap::default();
                for (id, impls, derives) in entries {
                    if non_blanket_impls
                        .insert(
                            SimplifiedType::Adt(SolverDefId::AdtId(id)),
                            (impls, derives),
                        )
                        .is_some()
                    {
                        return Err(serde::de::Error::custom("duplicate trait index type key"));
                    }
                }
                if map
                    .insert(
                        trait_id,
                        OneTraitImpls {
                            non_blanket_impls,
                            blanket_impls,
                        },
                    )
                    .is_some()
                {
                    return Err(serde::de::Error::custom("duplicate trait index trait key"));
                }
            }
            Ok(Self { map })
        }
    }
}
