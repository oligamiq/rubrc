(;@42acd ;)  (func (;52;) (type 6) (param i32 i32 i32 i32)
(;@42ace ;)    (local i32 i32 i32 i32 i64)
(;@42ad2 ;)    global.get 0
(;@42ad4 ;)    i32.const 16
(;@42ad6 ;)    i32.sub
(;@42ad7 ;)    local.tee 5
(;@42ad9 ;)    global.set 0
(;@42adb ;)    i32.const 1120648
(;@42ae0 ;)    i32.atomic.load
(;@42ae4 ;)    if ;; label = @1
(;@42ae6 ;)      local.get 5
(;@42ae8 ;)      i32.const 1120552
(;@42aed ;)      i32.store offset=12
(;@42af0 ;)      local.get 5
(;@42af2 ;)      local.get 5
(;@42af4 ;)      i32.const 12
(;@42af6 ;)      i32.add
(;@42af7 ;)      i32.store offset=4
(;@42afa ;)      i32.const 1120648
(;@42aff ;)      local.get 5
(;@42b01 ;)      i32.const 4
(;@42b03 ;)      i32.add
(;@42b04 ;)      i32.const 1071276
(;@42b09 ;)      call 43
(;@42b0b ;)    end
(;@42b0c ;)    i32.const 0
(;@42b0e ;)    i32.const 0
(;@42b10 ;)    i32.const 1
(;@42b12 ;)    i32.atomic.rmw8.cmpxchg_u offset=1120552
(;@42b18 ;)    if ;; label = @1
(;@42b1a ;)      i32.const 1120552
(;@42b1f ;)      call 44
(;@42b21 ;)    end
(;@42b22 ;)    block ;; label = @1
(;@42b24 ;)      block ;; label = @2
(;@42b26 ;)        block ;; label = @3
(;@42b28 ;)          block ;; label = @4
(;@42b2a ;)            block ;; label = @5
(;@42b2c ;)              block (result i32) ;; label = @6
(;@42b2e ;)                block ;; label = @7
(;@42b30 ;)                  block ;; label = @8
(;@42b32 ;)                    block ;; label = @9
(;@42b34 ;)                      block ;; label = @10
(;@42b36 ;)                        block ;; label = @11
(;@42b38 ;)                          block ;; label = @12
(;@42b3a ;)                            block ;; label = @13
(;@42b3c ;)                              i32.const 1120560
(;@42b41 ;)                              i32.load
(;@42b44 ;)                              i32.const 2
(;@42b46 ;)                              i32.ne
(;@42b47 ;)                              if ;; label = @14
(;@42b49 ;)                                block ;; label = @15
(;@42b4b ;)                                  global.get 1
(;@42b4d ;)                                  i32.const 168
(;@42b50 ;)                                  i32.add
(;@42b51 ;)                                  i32.load
(;@42b54 ;)                                  local.tee 4
(;@42b56 ;)                                  i32.const 2
(;@42b58 ;)                                  i32.le_u
(;@42b59 ;)                                  if ;; label = @16
(;@42b5b ;)                                    local.get 4
(;@42b5d ;)                                    call 45
(;@42b5f ;)                                    local.set 4
(;@42b61 ;)                                    br 1 (;@15;)
(;@42b63 ;)                                  end
(;@42b64 ;)                                  local.get 4
(;@42b66 ;)                                  i32.const 8
(;@42b68 ;)                                  i32.sub
(;@42b69 ;)                                  local.tee 4
(;@42b6b ;)                                  i32.const 1
(;@42b6d ;)                                  i32.atomic.rmw.add
(;@42b71 ;)                                  i32.const 0
(;@42b73 ;)                                  i32.lt_s
(;@42b74 ;)                                  br_if 3 (;@12;)
(;@42b76 ;)                                end
(;@42b77 ;)                                i32.const 1120568
(;@42b7c ;)                                i64.load
(;@42b7f ;)                                local.get 4
(;@42b81 ;)                                i64.load offset=8
(;@42b84 ;)                                local.get 4
(;@42b86 ;)                                i32.const 1
(;@42b88 ;)                                i32.atomic.rmw.sub
(;@42b8c ;)                                i32.const 1
(;@42b8e ;)                                i32.eq
(;@42b8f ;)                                if ;; label = @15
(;@42b91 ;)                                  local.get 4
(;@42b93 ;)                                  call 46
(;@42b95 ;)                                end
(;@42b96 ;)                                i64.eq
(;@42b97 ;)                                br_if 1 (;@13;)
(;@42b99 ;)                              end
(;@42b9a ;)                              i32.const 0
(;@42b9c ;)                              i32.const 1
(;@42b9e ;)                              i32.const 0
(;@42ba0 ;)                              i32.atomic.rmw8.cmpxchg_u offset=1120552
(;@42ba6 ;)                              i32.const 1
(;@42ba8 ;)                              i32.ne
(;@42ba9 ;)                              if ;; label = @14
(;@42bab ;)                                i32.const 1120552
(;@42bb0 ;)                                call 47
(;@42bb2 ;)                              end
(;@42bb3 ;)                              block ;; label = @14
(;@42bb5 ;)                                block ;; label = @15
(;@42bb7 ;)                                  global.get 1
(;@42bb9 ;)                                  local.tee 4
(;@42bbb ;)                                  i32.load8_u offset=28
(;@42bbe ;)                                  if ;; label = @16
(;@42bc0 ;)                                    local.get 4
(;@42bc2 ;)                                    call 53
(;@42bc4 ;)                                    local.tee 4
(;@42bc6 ;)                                    i32.eqz
(;@42bc7 ;)                                    br_if 1 (;@15;)
(;@42bc9 ;)                                  end
(;@42bca ;)                                  local.get 4
(;@42bcc ;)                                  i32.load
(;@42bcf ;)                                  br_if 4 (;@11;)
(;@42bd1 ;)                                  local.get 4
(;@42bd3 ;)                                  i32.const -1
(;@42bd5 ;)                                  i32.store
(;@42bd8 ;)                                  local.get 4
(;@42bda ;)                                  i32.load offset=4
(;@42bdd ;)                                  local.tee 7
(;@42bdf ;)                                  i32.const -1
(;@42be1 ;)                                  i32.eq
(;@42be2 ;)                                  br_if 1 (;@14;)
(;@42be4 ;)                                  local.get 1
(;@42be6 ;)                                  i32.eqz
(;@42be7 ;)                                  if ;; label = @16
(;@42be9 ;)                                    block ;; label = @17
(;@42beb ;)                                      block ;; label = @18
(;@42bed ;)                                        local.get 7
(;@42bef ;)                                        local.get 4
(;@42bf1 ;)                                        i32.load offset=12
(;@42bf4 ;)                                        local.tee 1
(;@42bf6 ;)                                        i32.sub
(;@42bf7 ;)                                        local.get 3
(;@42bf9 ;)                                        i32.lt_u
(;@42bfa ;)                                        if ;; label = @19
(;@42bfc ;)                                          local.get 4
(;@42bfe ;)                                          i32.const 4
(;@42c00 ;)                                          i32.add
(;@42c01 ;)                                          local.get 1
(;@42c03 ;)                                          local.get 3
(;@42c05 ;)                                          i32.const 1
(;@42c07 ;)                                          i32.const 1
(;@42c09 ;)                                          call 51
(;@42c0b ;)                                          local.get 4
(;@42c0d ;)                                          i32.load offset=12
(;@42c10 ;)                                          local.set 1
(;@42c12 ;)                                          br 1 (;@18;)
(;@42c14 ;)                                        end
(;@42c15 ;)                                        local.get 3
(;@42c17 ;)                                        i32.eqz
(;@42c18 ;)                                        br_if 1 (;@17;)
(;@42c1a ;)                                      end
(;@42c1b ;)                                      local.get 3
(;@42c1d ;)                                      i32.eqz
(;@42c1e ;)                                      br_if 0 (;@17;)
(;@42c20 ;)                                      local.get 4
(;@42c22 ;)                                      i32.load offset=8
(;@42c25 ;)                                      local.get 1
(;@42c27 ;)                                      i32.add
(;@42c28 ;)                                      local.get 2
(;@42c2a ;)                                      local.get 3
(;@42c2c ;)                                      memory.copy
(;@42c30 ;)                                    end
(;@42c31 ;)                                    local.get 4
(;@42c33 ;)                                    local.get 1
(;@42c35 ;)                                    local.get 3
(;@42c37 ;)                                    i32.add
(;@42c38 ;)                                    i32.store offset=12
(;@42c3b ;)                                    br 14 (;@2;)
(;@42c3d ;)                                  end
(;@42c3e ;)                                  block ;; label = @16
(;@42c40 ;)                                    block ;; label = @17
(;@42c42 ;)                                      local.get 4
(;@42c44 ;)                                      i32.load offset=16
(;@42c47 ;)                                      local.get 4
(;@42c49 ;)                                      i32.load offset=24
(;@42c4c ;)                                      local.tee 1
(;@42c4e ;)                                      i32.sub
(;@42c4f ;)                                      local.get 3
(;@42c51 ;)                                      i32.lt_u
(;@42c52 ;)                                      if ;; label = @18
(;@42c54 ;)                                        local.get 4
(;@42c56 ;)                                        i32.const 16
(;@42c58 ;)                                        i32.add
(;@42c59 ;)                                        local.get 1
(;@42c5b ;)                                        local.get 3
(;@42c5d ;)                                        i32.const 1
(;@42c5f ;)                                        i32.const 1
(;@42c61 ;)                                        call 51
(;@42c63 ;)                                        local.get 4
(;@42c65 ;)                                        i32.load offset=24
(;@42c68 ;)                                        local.set 1
(;@42c6a ;)                                        br 1 (;@17;)
(;@42c6c ;)                                      end
(;@42c6d ;)                                      local.get 3
(;@42c6f ;)                                      i32.eqz
(;@42c70 ;)                                      br_if 1 (;@16;)
(;@42c72 ;)                                    end
(;@42c73 ;)                                    local.get 3
(;@42c75 ;)                                    i32.eqz
(;@42c76 ;)                                    br_if 0 (;@16;)
(;@42c78 ;)                                    local.get 4
(;@42c7a ;)                                    i32.load offset=20
(;@42c7d ;)                                    local.get 1
(;@42c7f ;)                                    i32.add
(;@42c80 ;)                                    local.get 2
(;@42c82 ;)                                    local.get 3
(;@42c84 ;)                                    memory.copy
(;@42c88 ;)                                  end
(;@42c89 ;)                                  local.get 4
(;@42c8b ;)                                  local.get 1
(;@42c8d ;)                                  local.get 3
(;@42c8f ;)                                  i32.add
(;@42c90 ;)                                  i32.store offset=24
(;@42c93 ;)                                  br 13 (;@2;)
(;@42c95 ;)                                end
(;@42c96 ;)                                i32.const 1089084
(;@42c9b ;)                                call 54
(;@42c9d ;)                                unreachable
(;@42c9e ;)                              end
(;@42c9f ;)                              local.get 4
(;@42ca1 ;)                              i32.const 0
(;@42ca3 ;)                              i32.store
(;@42ca6 ;)                              block ;; label = @14
(;@42ca8 ;)                                global.get 1
(;@42caa ;)                                i32.const 36
(;@42cac ;)                                i32.add
(;@42cad ;)                                local.tee 4
(;@42caf ;)                                i32.load8_u offset=8
(;@42cb2 ;)                                i32.eqz
(;@42cb3 ;)                                if ;; label = @15
(;@42cb5 ;)                                  local.get 4
(;@42cb7 ;)                                  i32.const 1
(;@42cb9 ;)                                  i32.store8 offset=8
(;@42cbc ;)                                  local.get 4
(;@42cbe ;)                                  i32.const 0
(;@42cc0 ;)                                  i32.store
(;@42cc3 ;)                                  br 1 (;@14;)
(;@42cc5 ;)                                end
(;@42cc6 ;)                                local.get 4
(;@42cc8 ;)                                i32.load
(;@42ccb ;)                                br_if 4 (;@10;)
(;@42ccd ;)                              end
(;@42cce ;)                              global.get 1
(;@42cd0 ;)                              i32.const 48
(;@42cd2 ;)                              i32.add
(;@42cd3 ;)                              local.tee 4
(;@42cd5 ;)                              i32.load8_u offset=4
(;@42cd8 ;)                              i32.const 1
(;@42cda ;)                              i32.eq
(;@42cdb ;)                              if ;; label = @14
(;@42cdd ;)                                local.get 4
(;@42cdf ;)                                i32.load
(;@42ce2 ;)                                local.set 4
(;@42ce4 ;)                                br 5 (;@9;)
(;@42ce6 ;)                              end
(;@42ce7 ;)                              local.get 4
(;@42ce9 ;)                              i32.const 1
(;@42ceb ;)                              i32.store8 offset=4
(;@42cee ;)                              local.get 4
(;@42cf0 ;)                              i32.const 0
(;@42cf2 ;)                              i32.store
(;@42cf5 ;)                              br 5 (;@8;)
(;@42cf7 ;)                            end
(;@42cf8 ;)                            i32.const 1120628
(;@42cfd ;)                            i32.const 1120608
(;@42d02 ;)                            local.get 1
(;@42d04 ;)                            i32.const 1
(;@42d06 ;)                            i32.and
(;@42d07 ;)                            local.tee 4
(;@42d09 ;)                            select
(;@42d0a ;)                            local.get 2
(;@42d0c ;)                            local.get 3
(;@42d0e ;)                            call 48
(;@42d10 ;)                            local.set 3
(;@42d12 ;)                            block ;; label = @13
(;@42d14 ;)                              i32.const 1120560
(;@42d19 ;)                              i32.load
(;@42d1c ;)                              i32.eqz
(;@42d1d ;)                              br_if 0 (;@13;)
(;@42d1f ;)                              i32.const 1120640
(;@42d24 ;)                              i32.const 1120620
(;@42d29 ;)                              local.get 4
(;@42d2b ;)                              select
(;@42d2c ;)                              i32.load
(;@42d2f ;)                              local.set 4
(;@42d31 ;)                              i32.const 1120564
(;@42d36 ;)                              i32.load
(;@42d39 ;)                              local.set 2
(;@42d3b ;)                              i32.const 1121824
(;@42d40 ;)                              i32.atomic.load8_u
(;@42d44 ;)                              i32.eqz
(;@42d45 ;)                              br_if 0 (;@13;)
(;@42d47 ;)                              i32.const 1121152
(;@42d4c ;)                              i32.atomic.load
(;@42d50 ;)                              if ;; label = @14
(;@42d52 ;)                                local.get 5
(;@42d54 ;)                                i32.const 1121152
(;@42d59 ;)                                i32.store offset=12
(;@42d5c ;)                                local.get 5
(;@42d5e ;)                                local.get 5
(;@42d60 ;)                                i32.const 12
(;@42d62 ;)                                i32.add
(;@42d63 ;)                                i32.store offset=4
(;@42d66 ;)                                i32.const 1121152
(;@42d6b ;)                                local.get 5
(;@42d6d ;)                                i32.const 4
(;@42d6f ;)                                i32.add
(;@42d70 ;)                                i32.const 1071356
(;@42d75 ;)                                call 43
(;@42d77 ;)                              end
(;@42d78 ;)                              i32.const 0
(;@42d7a ;)                              i32.const 0
(;@42d7c ;)                              i32.const 1
(;@42d7e ;)                              i32.atomic.rmw8.cmpxchg_u offset=1121156
(;@42d84 ;)                              if ;; label = @14
(;@42d86 ;)                                i32.const 1121156
(;@42d8b ;)                                call 44
(;@42d8d ;)                              end
(;@42d8e ;)                              block ;; label = @14
(;@42d90 ;)                                i32.const 1121824
(;@42d95 ;)                                i32.atomic.load8_u
(;@42d99 ;)                                i32.eqz
(;@42d9a ;)                                if ;; label = @15
(;@42d9c ;)                                  i32.const 0
(;@42d9e ;)                                  i32.const 1
(;@42da0 ;)                                  i32.const 0
(;@42da2 ;)                                  i32.atomic.rmw8.cmpxchg_u offset=1121156
(;@42da8 ;)                                  i32.const 1
(;@42daa ;)                                  i32.ne
(;@42dab ;)                                  br_if 1 (;@14;)
(;@42dad ;)                                  br 2 (;@13;)
(;@42daf ;)                                end
(;@42db0 ;)                                block ;; label = @15
(;@42db2 ;)                                  i32.const 1121168
(;@42db7 ;)                                  i32.load
(;@42dba ;)                                  i32.const 1
(;@42dbc ;)                                  i32.ne
(;@42dbd ;)                                  br_if 0 (;@15;)
(;@42dbf ;)                                  i32.const 1121172
(;@42dc4 ;)                                  i32.load
(;@42dc7 ;)                                  local.get 2
(;@42dc9 ;)                                  i32.ne
(;@42dca ;)                                  br_if 0 (;@15;)
(;@42dcc ;)                                  i32.const 56
(;@42dce ;)                                  i32.const 44
(;@42dd0 ;)                                  local.get 1
(;@42dd2 ;)                                  select
(;@42dd3 ;)                                  local.get 2
(;@42dd5 ;)                                  i32.store offset=1121160
(;@42dda ;)                                  i32.const 60
(;@42ddc ;)                                  i32.const 48
(;@42dde ;)                                  local.get 1
(;@42de0 ;)                                  select
(;@42de1 ;)                                  local.get 4
(;@42de3 ;)                                  i32.store offset=1121160
(;@42de8 ;)                                  i32.const 64
(;@42deb ;)                                  i32.const 52
(;@42ded ;)                                  local.get 1
(;@42def ;)                                  select
(;@42df0 ;)                                  i32.const 0
(;@42df2 ;)                                  i32.store8 offset=1121160
(;@42df7 ;)                                end
(;@42df8 ;)                                i32.const 0
(;@42dfa ;)                                i32.const 1
(;@42dfc ;)                                i32.const 0
(;@42dfe ;)                                i32.atomic.rmw8.cmpxchg_u offset=1121156
(;@42e04 ;)                                i32.const 1
(;@42e06 ;)                                i32.eq
(;@42e07 ;)                                br_if 1 (;@13;)
(;@42e09 ;)                              end
(;@42e0a ;)                              i32.const 1121156
(;@42e0f ;)                              call 47
(;@42e11 ;)                            end
(;@42e12 ;)                            local.get 0
(;@42e14 ;)                            i32.const 0
(;@42e16 ;)                            i32.store16
(;@42e19 ;)                            local.get 0
(;@42e1b ;)                            local.get 3
(;@42e1d ;)                            i32.store offset=4
(;@42e20 ;)                            i32.const 0
(;@42e22 ;)                            i32.const 1
(;@42e24 ;)                            i32.const 0
(;@42e26 ;)                            i32.atomic.rmw8.cmpxchg_u offset=1120552
(;@42e2c ;)                            i32.const 1
(;@42e2e ;)                            i32.eq
(;@42e2f ;)                            br_if 11 (;@1;)
(;@42e31 ;)                            i32.const 1120552
(;@42e36 ;)                            call 47
(;@42e38 ;)                            br 11 (;@1;)
(;@42e3a ;)                          end
(;@42e3b ;)                          unreachable
(;@42e3c ;)                        end
(;@42e3d ;)                        i32.const 1073184
(;@42e42 ;)                        call 55
(;@42e44 ;)                        unreachable
(;@42e45 ;)                      end
(;@42e46 ;)                      local.get 4
(;@42e48 ;)                      i32.const 4
(;@42e4a ;)                      i32.add
(;@42e4b ;)                      i32.load
(;@42e4e ;)                      local.set 7
(;@42e50 ;)                      block ;; label = @10
(;@42e52 ;)                        global.get 1
(;@42e54 ;)                        i32.const 48
(;@42e56 ;)                        i32.add
(;@42e57 ;)                        local.tee 6
(;@42e59 ;)                        i32.load8_u offset=4
(;@42e5c ;)                        i32.const 1
(;@42e5e ;)                        i32.eq
(;@42e5f ;)                        if ;; label = @11
(;@42e61 ;)                          local.get 7
(;@42e63 ;)                          br_if 1 (;@10;)
(;@42e65 ;)                          local.get 6
(;@42e67 ;)                          i32.load
(;@42e6a ;)                          local.set 4
(;@42e6c ;)                          br 2 (;@9;)
(;@42e6e ;)                        end
(;@42e6f ;)                        local.get 6
(;@42e71 ;)                        i32.const 1
(;@42e73 ;)                        i32.store8 offset=4
(;@42e76 ;)                        i32.const 0
(;@42e78 ;)                        local.set 4
(;@42e7a ;)                        local.get 6
(;@42e7c ;)                        i32.const 0
(;@42e7e ;)                        i32.store
(;@42e81 ;)                        local.get 7
(;@42e83 ;)                        i32.eqz
(;@42e84 ;)                        br_if 1 (;@9;)
(;@42e86 ;)                      end
(;@42e87 ;)                      local.get 3
(;@42e89 ;)                      call 240853
(;@42e8d ;)                      local.tee 6
(;@42e8f ;)                      local.get 2
(;@42e91 ;)                      local.get 3
(;@42e93 ;)                      call 242304
(;@42e97 ;)                      local.get 1
(;@42e99 ;)                      i32.eqz
(;@42e9a ;)                      br_if 2 (;@7;)
(;@42e9c ;)                      local.get 7
(;@42e9e ;)                      local.get 6
(;@42ea0 ;)                      local.get 3
(;@42ea2 ;)                      call 240870
(;@42ea6 ;)                      br 3 (;@6;)
(;@42ea8 ;)                    end
(;@42ea9 ;)                    local.get 4
(;@42eab ;)                    i32.eqz
(;@42eac ;)                    br_if 0 (;@8;)
(;@42eae ;)                    local.get 4
(;@42eb0 ;)                    local.get 2
(;@42eb2 ;)                    local.get 3
(;@42eb4 ;)                    call 0
(;@42eb6 ;)                    local.get 3
(;@42eb8 ;)                    local.set 4
(;@42eba ;)                    br 3 (;@5;)
(;@42ebc ;)                  end
(;@42ebd ;)                  local.get 1
(;@42ebf ;)                  i32.eqz
(;@42ec0 ;)                  br_if 4 (;@3;)
(;@42ec2 ;)                  local.get 5
(;@42ec4 ;)                  local.get 3
(;@42ec6 ;)                  i32.store offset=8
(;@42ec9 ;)                  local.get 5
(;@42ecb ;)                  local.get 2
(;@42ecd ;)                  i32.store offset=4
(;@42ed0 ;)                  i32.const 2
(;@42ed2 ;)                  local.get 5
(;@42ed4 ;)                  i32.const 4
(;@42ed6 ;)                  i32.add
(;@42ed7 ;)                  i32.const 1
(;@42ed9 ;)                  local.get 5
(;@42edb ;)                  i32.const 12
(;@42edd ;)                  i32.add
(;@42ede ;)                  call 1
(;@42ee0 ;)                  local.tee 1
(;@42ee2 ;)                  br_if 3 (;@4;)
(;@42ee4 ;)                  local.get 0
(;@42ee6 ;)                  local.get 5
(;@42ee8 ;)                  i32.load offset=12
(;@42eeb ;)                  i32.store offset=4
(;@42eee ;)                  local.get 0
(;@42ef0 ;)                  i32.const 0
(;@42ef2 ;)                  i32.store16
(;@42ef5 ;)                  br 6 (;@1;)
(;@42ef7 ;)                end
(;@42ef8 ;)                local.get 7
(;@42efa ;)                local.get 6
(;@42efc ;)                local.get 3
(;@42efe ;)                call 240872
(;@42f02 ;)              end
(;@42f03 ;)              local.set 4
(;@42f05 ;)              local.get 6
(;@42f07 ;)              local.get 3
(;@42f09 ;)              call 240865
(;@42f0d ;)            end
(;@42f0e ;)            local.get 0
(;@42f10 ;)            i32.const 0
(;@42f12 ;)            i32.store16
(;@42f15 ;)            local.get 0
(;@42f17 ;)            local.get 4
(;@42f19 ;)            i32.store offset=4
(;@42f1c ;)            br 3 (;@1;)
(;@42f1e ;)          end
(;@42f1f ;)          local.get 0
(;@42f21 ;)          local.get 1
(;@42f23 ;)          i32.store16 offset=2
(;@42f26 ;)          local.get 0
(;@42f28 ;)          i32.const 1
(;@42f2a ;)          i32.store16
(;@42f2d ;)          br 2 (;@1;)
(;@42f2f ;)        end
(;@42f30 ;)        local.get 5
(;@42f32 ;)        local.get 3
(;@42f34 ;)        i32.store offset=8
(;@42f37 ;)        local.get 5
(;@42f39 ;)        local.get 2
(;@42f3b ;)        i32.store offset=4
(;@42f3e ;)        i32.const 1
(;@42f40 ;)        local.set 4
(;@42f42 ;)        block ;; label = @3
(;@42f44 ;)          i32.const 1
(;@42f46 ;)          local.get 5
(;@42f48 ;)          i32.const 4
(;@42f4a ;)          i32.add
(;@42f4b ;)          i32.const 1
(;@42f4d ;)          local.get 5
(;@42f4f ;)          i32.const 12
(;@42f51 ;)          i32.add
(;@42f52 ;)          call 1
(;@42f54 ;)          local.tee 1
(;@42f56 ;)          i32.eqz
(;@42f57 ;)          if ;; label = @4
(;@42f59 ;)            local.get 0
(;@42f5b ;)            local.get 5
(;@42f5d ;)            i32.load offset=12
(;@42f60 ;)            i32.store offset=4
(;@42f63 ;)            i32.const 0
(;@42f65 ;)            local.set 4
(;@42f67 ;)            br 1 (;@3;)
(;@42f69 ;)          end
(;@42f6a ;)          local.get 0
(;@42f6c ;)          local.get 1
(;@42f6e ;)          i32.store16 offset=2
(;@42f71 ;)        end
(;@42f72 ;)        local.get 0
(;@42f74 ;)        local.get 4
(;@42f76 ;)        i32.store16
(;@42f79 ;)        br 1 (;@1;)
(;@42f7b ;)      end
(;@42f7c ;)      local.get 0
(;@42f7e ;)      local.get 3
(;@42f80 ;)      i32.store offset=4
(;@42f83 ;)      local.get 0
(;@42f85 ;)      i32.const 0
(;@42f87 ;)      i32.store16
(;@42f8a ;)      local.get 4
(;@42f8c ;)      local.get 4
(;@42f8e ;)      i32.load
(;@42f91 ;)      i32.const 1
(;@42f93 ;)      i32.add
(;@42f94 ;)      i32.store
(;@42f97 ;)    end
(;@42f98 ;)    local.get 5
(;@42f9a ;)    i32.const 16
(;@42f9c ;)    i32.add
(;@42f9d ;)    global.set 0
(;@42f9f ;)  )
