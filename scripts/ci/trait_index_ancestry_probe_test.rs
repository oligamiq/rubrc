use std::collections::HashMap;
mod hir_def {
    pub type ModuleId = super::Module;
}
trait HirDatabase {
    fn loc(&self, id: u32) -> Loc;
    fn name(&self, id: u32) -> String;
}
#[derive(Clone, Copy)]
struct Module(u32);
impl Module {
    fn block(self, _: &dyn HirDatabase) -> Option<Block> {
        None
    }
    fn krate(self, _: &dyn HirDatabase) -> u32 {
        1
    }
    fn name(self, db: &dyn HirDatabase) -> String {
        db.name(self.0)
    }
    fn containing_module(self, _: &dyn HirDatabase) -> Option<Self> {
        None
    }
}
struct Block;
struct BlockLoc {
    ast_id: u32,
}
impl Block {
    fn loc(&self, _: &dyn HirDatabase) -> BlockLoc {
        BlockLoc { ast_id: 0 }
    }
}
struct Loc {
    id: u32,
    container: Module,
}
struct Db {
    impls: HashMap<u32, (u32, u32)>,
    modules: HashMap<u32, String>,
}
impl HirDatabase for Db {
    fn loc(&self, id: u32) -> Loc {
        let (ast, module) = self.impls[&id];
        Loc {
            id: ast,
            container: Module(module),
        }
    }
    fn name(&self, id: u32) -> String {
        self.modules[&id].clone()
    }
}
#[derive(Clone, Copy, PartialEq)]
struct ImplId(u32);
impl ImplId {
    fn loc(self, db: &dyn HirDatabase) -> Loc {
        db.loc(self.0)
    }
}
struct Bucket {
    blanket_impls: Box<[ImplId]>,
    non_blanket_impls: HashMap<u32, (Box<[ImplId]>, Box<[u32]>)>,
}
struct TraitImpls {
    map: HashMap<u32, Bucket>,
}
include!("trait_index_ancestry_probe.rs");
fn index(id: u32) -> TraitImpls {
    TraitImpls {
        map: [(
            1,
            Bucket {
                blanket_impls: Box::new([]),
                non_blanket_impls: [(
                    2,
                    (
                        vec![ImplId(id)].into_boxed_slice(),
                        Box::new([]) as Box<[u32]>,
                    ),
                )]
                .into(),
            },
        )]
        .into(),
    }
}
fn db(id: u32, module: u32, name: &str) -> Db {
    Db {
        impls: [(id, (42, module))].into(),
        modules: [(module, name.into())].into(),
    }
}
#[test]
fn differing_module_and_impl_ids_can_have_equal_ancestry() {
    let a = db(1, 10, "scope");
    let b = db(2, 20, "scope");
    let r = index(1).cache_probe_ancestry_difference(&a, &index(2), &b);
    assert!(
        r.contains(
            "checked_lists=2 different_ancestry_lists=0 raw_equal_different_lists=0 missing_keys=0"
        ),
        "{r}"
    );
}
#[test]
fn equal_raw_id_cannot_hide_changed_scope() {
    let a = db(1, 10, "scope");
    let b = db(1, 10, "other");
    let r = index(1).cache_probe_ancestry_difference(&a, &index(1), &b);
    assert!(
        r.contains("different_ancestry_lists=1 raw_equal_different_lists=1"),
        "{r}"
    );
}
