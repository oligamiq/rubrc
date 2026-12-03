// Isolated index persistence prototype. Unsupported keys fail closed.
mod persistence_probe {
    use super::index_key_codec::Key;
    use super::*;
    use serde::{Deserialize, Deserializer, Serialize, Serializer};

    impl Serialize for InherentImpls {
        fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
            let mut entries = Vec::<(Key, Box<[ImplId]>)>::new();
            for (key, impls) in &self.map {
                let key = Key::try_from(key).map_err(serde::ser::Error::custom)?;
                entries.push((key, impls.clone()));
            }
            entries.serialize(serializer)
        }
    }
    impl<'de> Deserialize<'de> for InherentImpls {
        fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
            let entries = Vec::<(Key, Box<[ImplId]>)>::deserialize(deserializer)?;
            let mut map = FxHashMap::default();
            for (id, impls) in entries {
                let key = SimplifiedType::from(id);
                if map.insert(key, impls).is_some() {
                    return Err(serde::de::Error::custom("duplicate inherent index key"));
                }
            }
            Ok(Self { map })
        }
    }
}
