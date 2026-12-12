// Persist only owners from the already persisted definition map. Associated
// items and enum variants must be created by the live database, not replayed
// as raw child IDs from an earlier revision.
#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
enum LangOwner {
    Inherent(ImplId),
    Declaration(ModuleDefId),
}

impl LangOwner {
    fn visit(self, db: &dyn DefDatabase, mut visit: impl FnMut(AttrDefId, LangItemTarget)) {
        macro_rules! item {
            ($id:expr) => {{
                let id = $id;
                visit(id.into(), id.into());
            }};
        }
        macro_rules! associated {
            ($items:expr) => {
                for &(_, assoc) in $items.items.iter() {
                    match assoc {
                        AssocItemId::FunctionId(f) => item!(f),
                        AssocItemId::TypeAliasId(t) => item!(t),
                        AssocItemId::ConstId(c) => item!(c),
                    }
                }
            };
        }
        match self {
            Self::Inherent(id) => {
                item!(id);
                associated!(id.impl_items(db));
            }
            Self::Declaration(def) => match def {
                ModuleDefId::TraitId(id) => {
                    item!(id);
                    associated!(TraitItems::query(db, id));
                }
                ModuleDefId::AdtId(AdtId::EnumId(id)) => {
                    item!(id);
                    for &(variant, _) in id.enum_variants(db).variants.values() {
                        item!(variant);
                    }
                }
                ModuleDefId::AdtId(AdtId::StructId(id)) => item!(id),
                ModuleDefId::AdtId(AdtId::UnionId(id)) => item!(id),
                ModuleDefId::FunctionId(id) => item!(id),
                ModuleDefId::StaticId(id) => item!(id),
                ModuleDefId::TypeAliasId(id) => item!(id),
                ModuleDefId::ConstId(id) => item!(id),
                _ => {}
            },
        }
    }
}

#[salsa_macros::tracked(returns(ref), persist)]
fn lang_item_owners(db: &dyn DefDatabase, krate: Crate) -> Vec<LangOwner> {
    let map = crate_def_map(db, krate);
    let mut candidates = Vec::new();
    for (_, module) in map.modules() {
        let owners = module.scope.inherent_impls().map(LangOwner::Inherent)
            .chain(module.scope.declarations().map(LangOwner::Declaration));
        for owner in owners {
            let mut found = false;
            owner.visit(db, |attr, _| {
                found |= AttrFlags::lang_item(db, attr).is_some();
            });
            if found { candidates.push(owner); }
        }
    }
    candidates
}
