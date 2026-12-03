// Isolated wire keys: definition IDs use existing Salsa-aware serde, never
// raw addresses/IDs. Closure/coroutine interners remain unsupported (fail closed).
pub mod index_key_codec {
    use super::*;
    use hir_def::{AdtId, TypeAliasId};
    use rustc_ast_ir::Mutability;
    use rustc_type_ir::{FloatTy, IntTy, UintTy};
    use serde::{Deserialize, Serialize};
    #[derive(Serialize, Deserialize)]
    pub enum Key {
        Bool,
        Char,
        Int(Int),
        Uint(Uint),
        Float(Float),
        Adt(AdtId),
        Foreign(TypeAliasId),
        Str,
        Array,
        Slice,
        Ref(bool),
        Ptr(bool),
        Never,
        Tuple(usize),
        MarkerTraitObject,
        Trait(TraitId),
        FunctionDefinition(FunctionId),
        Function(usize),
        UnsafeBinder,
        Placeholder,
        Error,
    }
    macro_rules! scalar {
        ($wire:ident, $native:ident, $($variant:ident),+ $(,)?) => {
            #[derive(Serialize, Deserialize)]
            pub enum $wire { $($variant),+ }
            impl From<$native> for $wire {
                fn from(v:$native)->Self { match v { $($native::$variant=>Self::$variant),+ } }
            }
            impl From<$wire> for $native {
                fn from(v:$wire)->Self { match v { $($wire::$variant=>Self::$variant),+ } }
            }
        }
    }
    scalar!(Int, IntTy, Isize, I8, I16, I32, I64, I128);
    scalar!(Uint, UintTy, Usize, U8, U16, U32, U64, U128);
    scalar!(Float, FloatTy, F16, F32, F64, F128);
    impl TryFrom<&SimplifiedType> for Key {
        type Error = &'static str;
        fn try_from(v: &SimplifiedType) -> Result<Self, &'static str> {
            use SimplifiedType as S;
            Ok(match *v {
                S::Bool => Self::Bool,
                S::Char => Self::Char,
                S::Int(x) => Self::Int(x.into()),
                S::Uint(x) => Self::Uint(x.into()),
                S::Float(x) => Self::Float(x.into()),
                S::Adt(SolverDefId::AdtId(x)) => Self::Adt(x),
                S::Foreign(SolverDefId::TypeAliasId(x)) => Self::Foreign(x),
                S::Trait(SolverDefId::TraitId(x)) => Self::Trait(x),
                S::Closure(SolverDefId::FunctionId(x)) => Self::FunctionDefinition(x),
                S::Str => Self::Str,
                S::Array => Self::Array,
                S::Slice => Self::Slice,
                S::Ref(x) => Self::Ref(x == Mutability::Mut),
                S::Ptr(x) => Self::Ptr(x == Mutability::Mut),
                S::Never => Self::Never,
                S::Tuple(x) => Self::Tuple(x),
                S::Function(x) => Self::Function(x),
                S::MarkerTraitObject => Self::MarkerTraitObject,
                S::UnsafeBinder => Self::UnsafeBinder,
                S::Placeholder => Self::Placeholder,
                S::Error => Self::Error,
                _ => {
                    return Err(
                        "unsupported impl index key: closure/coroutine or unexpected definition kind",
                    );
                }
            })
        }
    }
    /// Samples for wire-roundtrip tests; no interned IDs are fabricated.
    pub fn scalar_samples() -> Vec<SimplifiedType> {
        use SimplifiedType as S;
        let mut cases = vec![
            S::Bool,
            S::Char,
            S::Str,
            S::Array,
            S::Slice,
            S::Never,
            S::MarkerTraitObject,
            S::UnsafeBinder,
            S::Placeholder,
            S::Error,
            S::Ref(Mutability::Mut),
            S::Ref(Mutability::Not),
            S::Ptr(Mutability::Mut),
            S::Ptr(Mutability::Not),
            S::Tuple(0),
            S::Tuple(4),
            S::Function(0),
            S::Function(3),
        ];
        cases.extend(
            [
                IntTy::Isize,
                IntTy::I8,
                IntTy::I16,
                IntTy::I32,
                IntTy::I64,
                IntTy::I128,
            ]
            .map(S::Int),
        );
        cases.extend(
            [
                UintTy::Usize,
                UintTy::U8,
                UintTy::U16,
                UintTy::U32,
                UintTy::U64,
                UintTy::U128,
            ]
            .map(S::Uint),
        );
        cases.extend([FloatTy::F16, FloatTy::F32, FloatTy::F64, FloatTy::F128].map(S::Float));
        cases
    }
    impl From<Key> for SimplifiedType {
        fn from(v: Key) -> Self {
            match v {
                Key::Bool => Self::Bool,
                Key::Char => Self::Char,
                Key::Int(x) => Self::Int(x.into()),
                Key::Uint(x) => Self::Uint(x.into()),
                Key::Float(x) => Self::Float(x.into()),
                Key::Adt(x) => Self::Adt(SolverDefId::AdtId(x)),
                Key::Foreign(x) => Self::Foreign(SolverDefId::TypeAliasId(x)),
                Key::Trait(x) => Self::Trait(SolverDefId::TraitId(x)),
                Key::FunctionDefinition(x) => Self::Closure(SolverDefId::FunctionId(x)),
                Key::Str => Self::Str,
                Key::Array => Self::Array,
                Key::Slice => Self::Slice,
                Key::Ref(x) => Self::Ref(if x { Mutability::Mut } else { Mutability::Not }),
                Key::Ptr(x) => Self::Ptr(if x { Mutability::Mut } else { Mutability::Not }),
                Key::Never => Self::Never,
                Key::Tuple(x) => Self::Tuple(x),
                Key::Function(x) => Self::Function(x),
                Key::MarkerTraitObject => Self::MarkerTraitObject,
                Key::UnsafeBinder => Self::UnsafeBinder,
                Key::Placeholder => Self::Placeholder,
                Key::Error => Self::Error,
            }
        }
    }
}
