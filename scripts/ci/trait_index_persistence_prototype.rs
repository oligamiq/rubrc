// Companion index persistence codec. Unsupported keys fail closed.
mod trait_persistence_probe {
    use super::index_key_codec::Key;
    use super::*;
    use serde::{Deserialize, Deserializer, Serialize, Serializer};
    type Bucket = (
        Vec<(Key, Box<[ImplId]>, Box<[BuiltinDeriveImplId]>)>,
        Box<[ImplId]>,
    );
    impl Serialize for TraitImpls {
        fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
            let mut traits = Vec::<(TraitId, Bucket)>::new();
            for (trait_id, data) in &self.map {
                let mut entries = Vec::new();
                for (key, (impls, derives)) in &data.non_blanket_impls {
                    let key = Key::try_from(key).map_err(serde::ser::Error::custom)?;
                    entries.push((key, impls.clone(), derives.clone()));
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
                        .insert(SimplifiedType::from(id), (impls, derives))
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
