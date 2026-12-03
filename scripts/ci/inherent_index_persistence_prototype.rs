// Isolated feasibility prototype. Only ADT keys are supported; all other keys
// FAIL serialization, never disappear. This is NOT ready for a real sysroot.
mod persistence_probe {
    use super::*;
    use serde::{Serialize, Serializer, Deserialize, Deserializer};
    use hir_def::AdtId;

    impl Serialize for InherentImpls {
        fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
            let mut entries = Vec::<(AdtId, Box<[ImplId]>)>::new();
            for (key, impls) in &self.map {
                match key {
                    SimplifiedType::Adt(SolverDefId::AdtId(id)) => entries.push((*id, impls.clone())),
                    _ => return Err(serde::ser::Error::custom("inherent index prototype supports only ADT keys")),
                }
            }
            entries.serialize(serializer)
        }
    }
    impl<'de> Deserialize<'de> for InherentImpls {
        fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
            let entries = Vec::<(AdtId, Box<[ImplId]>)>::deserialize(deserializer)?;
            let mut map = FxHashMap::default();
            for (id, impls) in entries {
                let key = SimplifiedType::Adt(SolverDefId::AdtId(id));
                if map.insert(key, impls).is_some() {
                    return Err(serde::de::Error::custom("duplicate inherent index key"));
                }
            }
            Ok(Self { map })
        }
    }
}
