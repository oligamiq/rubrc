(;@42abd ;)  (func (;48;) (type 3) (param i32 i32 i32) (result i32)
(;@42abe ;)    (local i32 i32 i32 i32 i32 i32 i32 i32 i32 i32)
(;@42ac0 ;)    local.get 0
(;@42ac2 ;)    i32.load offset=12
(;@42ac5 ;)    local.tee 9
(;@42ac7 ;)    local.get 2
(;@42ac9 ;)    i32.add
(;@42aca ;)    local.set 3
(;@42acc ;)    block ;; label = @1
(;@42ace ;)      block ;; label = @2
(;@42ad0 ;)        local.get 3
(;@42ad2 ;)        local.get 9
(;@42ad4 ;)        i32.ge_u
(;@42ad5 ;)        if ;; label = @3
(;@42ad7 ;)          local.get 3
(;@42ad9 ;)          local.get 0
(;@42adb ;)          i32.load
(;@42ade ;)          local.tee 4
(;@42ae0 ;)          i32.gt_u
(;@42ae1 ;)          br_if 1 (;@2;)
(;@42ae3 ;)          local.get 0
(;@42ae5 ;)          i32.load offset=8
(;@42ae8 ;)          local.set 5
(;@42aea ;)          local.get 4
(;@42aec ;)          local.set 3
(;@42aee ;)          br 2 (;@1;)
(;@42af0 ;)        end
(;@42af1 ;)        i32.const 1098692
(;@42af6 ;)        i32.const 17
(;@42af8 ;)        i32.const 1075696
(;@42afd ;)        call 207
(;@42b00 ;)        unreachable
(;@42b01 ;)      end
(;@42b02 ;)      local.get 2
(;@42b04 ;)      local.get 4
(;@42b06 ;)      local.get 9
(;@42b08 ;)      i32.sub
(;@42b09 ;)      local.tee 5
(;@42b0b ;)      i32.le_u
(;@42b0c ;)      if (result i32) ;; label = @2
(;@42b0e ;)        local.get 4
(;@42b10 ;)      else
(;@42b11 ;)        local.get 0
(;@42b13 ;)        local.get 9
(;@42b15 ;)        local.get 2
(;@42b17 ;)        i32.const 1
(;@42b19 ;)        i32.const 1
(;@42b1b ;)        call 51
(;@42b1d ;)        local.get 4
(;@42b1f ;)        local.get 0
(;@42b21 ;)        i32.load offset=12
(;@42b24 ;)        local.tee 9
(;@42b26 ;)        i32.sub
(;@42b27 ;)        local.set 5
(;@42b29 ;)        local.get 0
(;@42b2b ;)        i32.load
(;@42b2e ;)      end
(;@42b2f ;)      local.set 3
(;@42b31 ;)      block ;; label = @2
(;@42b33 ;)        local.get 0
(;@42b35 ;)        i32.load offset=8
(;@42b38 ;)        local.tee 6
(;@42b3a ;)        local.get 5
(;@42b3c ;)        i32.le_u
(;@42b3d ;)        br_if 0 (;@2;)
(;@42b3f ;)        local.get 9
(;@42b41 ;)        local.get 4
(;@42b43 ;)        local.get 6
(;@42b45 ;)        i32.sub
(;@42b46 ;)        local.tee 8
(;@42b48 ;)        i32.sub
(;@42b49 ;)        local.tee 7
(;@42b4b ;)        local.get 3
(;@42b4d ;)        local.get 4
(;@42b4f ;)        i32.sub
(;@42b50 ;)        i32.le_u
(;@42b51 ;)        local.get 7
(;@42b53 ;)        local.get 8
(;@42b55 ;)        i32.lt_u
(;@42b56 ;)        i32.and
(;@42b57 ;)        i32.eqz
(;@42b58 ;)        if ;; label = @3
(;@42b5a ;)          local.get 3
(;@42b5c ;)          local.get 8
(;@42b5e ;)          i32.sub
(;@42b5f ;)          local.set 5
(;@42b61 ;)          local.get 8
(;@42b63 ;)          if ;; label = @4
(;@42b65 ;)            local.get 0
(;@42b67 ;)            i32.load offset=4
(;@42b6a ;)            local.tee 4
(;@42b6c ;)            local.get 5
(;@42b6e ;)            i32.add
(;@42b6f ;)            local.get 4
(;@42b71 ;)            local.get 6
(;@42b73 ;)            i32.add
(;@42b74 ;)            local.get 8
(;@42b76 ;)            memory.copy
(;@42b7a ;)          end
(;@42b7b ;)          local.get 0
(;@42b7d ;)          local.get 5
(;@42b7f ;)          i32.store offset=8
(;@42b82 ;)          br 2 (;@1;)
(;@42b84 ;)        end
(;@42b85 ;)        local.get 7
(;@42b87 ;)        i32.eqz
(;@42b88 ;)        br_if 0 (;@2;)
(;@42b8a ;)        local.get 4
(;@42b8c ;)        local.get 0
(;@42b8e ;)        i32.load offset=4
(;@42b91 ;)        local.tee 5
(;@42b93 ;)        i32.add
(;@42b94 ;)        local.get 5
(;@42b96 ;)        local.get 7
(;@42b98 ;)        memory.copy
(;@42b9c ;)      end
(;@42b9d ;)      local.get 6
(;@42b9f ;)      local.set 5
(;@42ba1 ;)    end
(;@42ba2 ;)    i32.const 0
(;@42ba4 ;)    local.set 4
(;@42ba6 ;)    local.get 3
(;@42ba8 ;)    i32.const 0
(;@42baa ;)    local.get 5
(;@42bac ;)    local.get 9
(;@42bae ;)    i32.add
(;@42baf ;)    local.tee 11
(;@42bb1 ;)    local.get 3
(;@42bb3 ;)    i32.ge_u
(;@42bb4 ;)    select
(;@42bb5 ;)    local.set 8
(;@42bb7 ;)    block ;; label = @1
(;@42bb9 ;)      local.get 2
(;@42bbb ;)      local.get 3
(;@42bbd ;)      local.get 11
(;@42bbf ;)      local.get 8
(;@42bc1 ;)      i32.sub
(;@42bc2 ;)      local.tee 7
(;@42bc4 ;)      i32.sub
(;@42bc5 ;)      local.tee 6
(;@42bc7 ;)      i32.gt_u
(;@42bc8 ;)      if ;; label = @2
(;@42bca ;)        local.get 6
(;@42bcc ;)        if (result i32) ;; label = @3
(;@42bce ;)          local.get 0
(;@42bd0 ;)          i32.load offset=4
(;@42bd3 ;)          local.get 7
(;@42bd5 ;)          i32.add
(;@42bd6 ;)          local.set 3
(;@42bd8 ;)          loop ;; label = @4
(;@42bda ;)            local.get 2
(;@42bdc ;)            local.get 4
(;@42bde ;)            i32.eq
(;@42bdf ;)            br_if 3 (;@1;)
(;@42be1 ;)            local.get 3
(;@42be3 ;)            local.get 4
(;@42be5 ;)            i32.add
(;@42be6 ;)            local.get 1
(;@42be8 ;)            local.get 4
(;@42bea ;)            i32.add
(;@42beb ;)            i32.load8_u
(;@42bee ;)            i32.store8
(;@42bf1 ;)            local.get 6
(;@42bf3 ;)            local.get 4
(;@42bf5 ;)            i32.const 1
(;@42bf7 ;)            i32.add
(;@42bf8 ;)            local.tee 4
(;@42bfa ;)            i32.ne
(;@42bfb ;)            br_if 0 (;@4;)
(;@42bfd ;)          end
(;@42bfe ;)          local.get 1
(;@42c00 ;)          local.get 4
(;@42c02 ;)          i32.add
(;@42c03 ;)        else
(;@42c04 ;)          local.get 1
(;@42c06 ;)        end
(;@42c07 ;)        local.tee 6
(;@42c09 ;)        local.get 1
(;@42c0b ;)        local.get 2
(;@42c0d ;)        i32.add
(;@42c0e ;)        local.tee 10
(;@42c10 ;)        i32.eq
(;@42c11 ;)        br_if 1 (;@1;)
(;@42c13 ;)        local.get 10
(;@42c15 ;)        local.get 6
(;@42c17 ;)        i32.sub
(;@42c18 ;)        local.tee 3
(;@42c1a ;)        i32.const 3
(;@42c1c ;)        i32.and
(;@42c1d ;)        local.set 1
(;@42c1f ;)        local.get 0
(;@42c21 ;)        i32.load offset=4
(;@42c24 ;)        local.set 7
(;@42c26 ;)        i32.const 0
(;@42c28 ;)        local.set 5
(;@42c2a ;)        block ;; label = @3
(;@42c2c ;)          local.get 6
(;@42c2e ;)          local.get 10
(;@42c30 ;)          i32.sub
(;@42c31 ;)          i32.const -4
(;@42c33 ;)          i32.le_u
(;@42c34 ;)          if ;; label = @4
(;@42c36 ;)            local.get 3
(;@42c38 ;)            i32.const -4
(;@42c3a ;)            i32.and
(;@42c3b ;)            local.set 3
(;@42c3d ;)            loop ;; label = @5
(;@42c3f ;)              local.get 5
(;@42c41 ;)              local.get 7
(;@42c43 ;)              i32.add
(;@42c44 ;)              local.tee 11
(;@42c46 ;)              local.get 5
(;@42c48 ;)              local.get 6
(;@42c4a ;)              i32.add
(;@42c4b ;)              local.tee 8
(;@42c4d ;)              i32.load8_u
(;@42c50 ;)              i32.store8
(;@42c53 ;)              local.get 11
(;@42c55 ;)              i32.const 1
(;@42c57 ;)              i32.add
(;@42c58 ;)              local.get 8
(;@42c5a ;)              i32.const 1
(;@42c5c ;)              i32.add
(;@42c5d ;)              i32.load8_u
(;@42c60 ;)              i32.store8
(;@42c63 ;)              local.get 11
(;@42c65 ;)              i32.const 2
(;@42c67 ;)              i32.add
(;@42c68 ;)              local.get 8
(;@42c6a ;)              i32.const 2
(;@42c6c ;)              i32.add
(;@42c6d ;)              i32.load8_u
(;@42c70 ;)              i32.store8
(;@42c73 ;)              local.get 11
(;@42c75 ;)              i32.const 3
(;@42c77 ;)              i32.add
(;@42c78 ;)              local.get 8
(;@42c7a ;)              i32.const 3
(;@42c7c ;)              i32.add
(;@42c7d ;)              i32.load8_u
(;@42c80 ;)              i32.store8
(;@42c83 ;)              local.get 3
(;@42c85 ;)              local.get 5
(;@42c87 ;)              i32.const 4
(;@42c89 ;)              i32.add
(;@42c8a ;)              local.tee 5
(;@42c8c ;)              i32.ne
(;@42c8d ;)              br_if 0 (;@5;)
(;@42c8f ;)            end
(;@42c90 ;)            local.get 1
(;@42c92 ;)            i32.eqz
(;@42c93 ;)            br_if 1 (;@3;)
(;@42c95 ;)          end
(;@42c96 ;)          local.get 5
(;@42c98 ;)          local.get 6
(;@42c9a ;)          i32.add
(;@42c9b ;)          local.set 3
(;@42c9d ;)          local.get 5
(;@42c9f ;)          local.get 7
(;@42ca1 ;)          i32.add
(;@42ca2 ;)          local.set 5
(;@42ca4 ;)          loop ;; label = @4
(;@42ca6 ;)            local.get 5
(;@42ca8 ;)            local.get 3
(;@42caa ;)            i32.load8_u
(;@42cad ;)            i32.store8
(;@42cb0 ;)            local.get 3
(;@42cb2 ;)            i32.const 1
(;@42cb4 ;)            i32.add
(;@42cb5 ;)            local.set 3
(;@42cb7 ;)            local.get 5
(;@42cb9 ;)            i32.const 1
(;@42cbb ;)            i32.add
(;@42cbc ;)            local.set 5
(;@42cbe ;)            local.get 1
(;@42cc0 ;)            i32.const 1
(;@42cc2 ;)            i32.sub
(;@42cc3 ;)            local.tee 1
(;@42cc5 ;)            br_if 0 (;@4;)
(;@42cc7 ;)          end
(;@42cc8 ;)        end
(;@42cc9 ;)        local.get 4
(;@42ccb ;)        local.get 10
(;@42ccd ;)        i32.add
(;@42cce ;)        local.get 6
(;@42cd0 ;)        i32.sub
(;@42cd1 ;)        local.set 4
(;@42cd3 ;)        br 1 (;@1;)
(;@42cd5 ;)      end
(;@42cd6 ;)      local.get 2
(;@42cd8 ;)      i32.eqz
(;@42cd9 ;)      br_if 0 (;@1;)
(;@42cdb ;)      local.get 2
(;@42cdd ;)      i32.const 3
(;@42cdf ;)      i32.and
(;@42ce0 ;)      local.set 12
(;@42ce2 ;)      local.get 0
(;@42ce4 ;)      i32.load offset=4
(;@42ce7 ;)      local.set 5
(;@42ce9 ;)      i32.const 0
(;@42ceb ;)      local.set 3
(;@42ced ;)      local.get 2
(;@42cef ;)      i32.const 4
(;@42cf1 ;)      i32.ge_u
(;@42cf2 ;)      if ;; label = @2
(;@42cf4 ;)        local.get 5
(;@42cf6 ;)        local.get 7
(;@42cf8 ;)        i32.add
(;@42cf9 ;)        local.set 6
(;@42cfb ;)        local.get 2
(;@42cfd ;)        i32.const 2147483644
(;@42d03 ;)        i32.and
(;@42d04 ;)        local.set 4
(;@42d06 ;)        loop ;; label = @3
(;@42d08 ;)          local.get 3
(;@42d0a ;)          local.get 6
(;@42d0c ;)          i32.add
(;@42d0d ;)          local.tee 10
(;@42d0f ;)          local.get 1
(;@42d11 ;)          local.get 3
(;@42d13 ;)          i32.add
(;@42d14 ;)          local.tee 7
(;@42d16 ;)          i32.load8_u
(;@42d19 ;)          i32.store8
(;@42d1c ;)          local.get 10
(;@42d1e ;)          i32.const 1
(;@42d20 ;)          i32.add
(;@42d21 ;)          local.get 7
(;@42d23 ;)          i32.const 1
(;@42d25 ;)          i32.add
(;@42d26 ;)          i32.load8_u
(;@42d29 ;)          i32.store8
(;@42d2c ;)          local.get 10
(;@42d2e ;)          i32.const 2
(;@42d30 ;)          i32.add
(;@42d31 ;)          local.get 7
(;@42d33 ;)          i32.const 2
(;@42d35 ;)          i32.add
(;@42d36 ;)          i32.load8_u
(;@42d39 ;)          i32.store8
(;@42d3c ;)          local.get 10
(;@42d3e ;)          i32.const 3
(;@42d40 ;)          i32.add
(;@42d41 ;)          local.get 7
(;@42d43 ;)          i32.const 3
(;@42d45 ;)          i32.add
(;@42d46 ;)          i32.load8_u
(;@42d49 ;)          i32.store8
(;@42d4c ;)          local.get 4
(;@42d4e ;)          local.get 3
(;@42d50 ;)          i32.const 4
(;@42d52 ;)          i32.add
(;@42d53 ;)          local.tee 3
(;@42d55 ;)          i32.ne
(;@42d56 ;)          br_if 0 (;@3;)
(;@42d58 ;)        end
(;@42d59 ;)        local.get 2
(;@42d5b ;)        local.set 4
(;@42d5d ;)        local.get 12
(;@42d5f ;)        i32.eqz
(;@42d60 ;)        br_if 1 (;@1;)
(;@42d62 ;)      end
(;@42d63 ;)      local.get 1
(;@42d65 ;)      local.get 3
(;@42d67 ;)      i32.add
(;@42d68 ;)      local.set 4
(;@42d6a ;)      local.get 5
(;@42d6c ;)      local.get 3
(;@42d6e ;)      local.get 11
(;@42d70 ;)      i32.add
(;@42d71 ;)      local.get 8
(;@42d73 ;)      i32.sub
(;@42d74 ;)      i32.add
(;@42d75 ;)      local.set 3
(;@42d77 ;)      loop ;; label = @2
(;@42d79 ;)        local.get 3
(;@42d7b ;)        local.get 4
(;@42d7d ;)        i32.load8_u
(;@42d80 ;)        i32.store8
(;@42d83 ;)        local.get 4
(;@42d85 ;)        i32.const 1
(;@42d87 ;)        i32.add
(;@42d88 ;)        local.set 4
(;@42d8a ;)        local.get 3
(;@42d8c ;)        i32.const 1
(;@42d8e ;)        i32.add
(;@42d8f ;)        local.set 3
(;@42d91 ;)        local.get 12
(;@42d93 ;)        i32.const 1
(;@42d95 ;)        i32.sub
(;@42d96 ;)        local.tee 12
(;@42d98 ;)        br_if 0 (;@2;)
(;@42d9a ;)      end
(;@42d9b ;)      local.get 2
(;@42d9d ;)      local.set 4
(;@42d9f ;)    end
(;@42da0 ;)    local.get 0
(;@42da2 ;)    local.get 4
(;@42da4 ;)    local.get 9
(;@42da6 ;)    i32.add
(;@42da7 ;)    i32.store offset=12
(;@42daa ;)    local.get 2
(;@42dac ;)  )
