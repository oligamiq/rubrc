(;@4346d ;)  (func (;668;) (type 8) (param i32 i32 i32 i32) (result i32)
(;@4346e ;)    (local i32 i32 i32 i32 i32 i32 i32 i32 i32)
(;@43470 ;)    global.get 0
(;@43472 ;)    i32.const 32
(;@43474 ;)    i32.sub
(;@43475 ;)    local.tee 4
(;@43477 ;)    global.set 0
(;@43479 ;)    i32.const 1121080
(;@4347e ;)    i32.atomic.load
(;@43482 ;)    if ;; label = @1
(;@43484 ;)      local.get 4
(;@43486 ;)      i32.const 1120664
(;@4348b ;)      i32.store offset=12
(;@4348e ;)      local.get 4
(;@43490 ;)      local.get 4
(;@43492 ;)      i32.const 12
(;@43494 ;)      i32.add
(;@43495 ;)      i32.store offset=20
(;@43498 ;)      i32.const 1121080
(;@4349d ;)      local.get 4
(;@4349f ;)      i32.const 20
(;@434a1 ;)      i32.add
(;@434a2 ;)      i32.const 1071236
(;@434a7 ;)      call 43
(;@434a9 ;)    end
(;@434aa ;)    block ;; label = @1
(;@434ac ;)      block ;; label = @2
(;@434ae ;)        block ;; label = @3
(;@434b0 ;)          block ;; label = @4
(;@434b2 ;)            block ;; label = @5
(;@434b4 ;)              block ;; label = @6
(;@434b6 ;)                block ;; label = @7
(;@434b8 ;)                  block ;; label = @8
(;@434ba ;)                    block ;; label = @9
(;@434bc ;)                      block ;; label = @10
(;@434be ;)                        block ;; label = @11
(;@434c0 ;)                          block ;; label = @12
(;@434c2 ;)                            local.get 0
(;@434c4 ;)                            i32.const 3
(;@434c6 ;)                            i32.ge_u
(;@434c7 ;)                            if ;; label = @13
(;@434c9 ;)                              local.get 0
(;@434cb ;)                              call 408
(;@434ce ;)                              i32.eqz
(;@434cf ;)                              br_if 1 (;@12;)
(;@434d1 ;)                              i32.const 69
(;@434d4 ;)                              local.set 5
(;@434d6 ;)                              br 12 (;@1;)
(;@434d8 ;)                            end
(;@434d9 ;)                            local.get 0
(;@434db ;)                            i32.eqz
(;@434dc ;)                            if ;; label = @13
(;@434de ;)                              i32.const 8
(;@434e0 ;)                              local.set 5
(;@434e2 ;)                              br 12 (;@1;)
(;@434e4 ;)                            end
(;@434e5 ;)                            local.get 2
(;@434e7 ;)                            i32.eqz
(;@434e8 ;)                            br_if 10 (;@2;)
(;@434ea ;)                            block ;; label = @13
(;@434ec ;)                              local.get 0
(;@434ee ;)                              i32.const 1
(;@434f0 ;)                              i32.eq
(;@434f1 ;)                              if ;; label = @14
(;@434f3 ;)                                loop ;; label = @15
(;@434f5 ;)                                  local.get 4
(;@434f7 ;)                                  i32.const 20
(;@434f9 ;)                                  i32.add
(;@434fa ;)                                  local.tee 9
(;@434fc ;)                                  local.get 1
(;@434fe ;)                                  i32.const 8
(;@43500 ;)                                  call 242308
(;@43504 ;)                                  local.get 4
(;@43506 ;)                                  i32.load offset=24
(;@43509 ;)                                  local.tee 0
(;@4350b ;)                                  i32.const 0
(;@4350d ;)                                  i32.lt_s
(;@4350e ;)                                  br_if 4 (;@11;)
(;@43510 ;)                                  local.get 4
(;@43512 ;)                                  i32.load offset=20
(;@43515 ;)                                  local.set 8
(;@43517 ;)                                  block ;; label = @16
(;@43519 ;)                                    local.get 0
(;@4351b ;)                                    if ;; label = @17
(;@4351d ;)                                      local.get 0
(;@4351f ;)                                      call 1272
(;@43522 ;)                                      local.tee 7
(;@43524 ;)                                      i32.eqz
(;@43525 ;)                                      br_if 7 (;@10;)
(;@43527 ;)                                      local.get 7
(;@43529 ;)                                      local.get 8
(;@4352b ;)                                      local.get 0
(;@4352d ;)                                      call 242308
(;@43531 ;)                                      local.get 9
(;@43533 ;)                                      i32.const 0
(;@43535 ;)                                      local.get 7
(;@43537 ;)                                      local.get 0
(;@43539 ;)                                      call 52
(;@4353b ;)                                      local.get 7
(;@4353d ;)                                      call 1273
(;@43540 ;)                                      br 1 (;@16;)
(;@43542 ;)                                    end
(;@43543 ;)                                    i32.const 1
(;@43545 ;)                                    local.get 8
(;@43547 ;)                                    i32.const 0
(;@43549 ;)                                    call 242308
(;@4354d ;)                                    local.get 4
(;@4354f ;)                                    i32.const 20
(;@43551 ;)                                    i32.add
(;@43552 ;)                                    i32.const 0
(;@43554 ;)                                    i32.const 1
(;@43556 ;)                                    i32.const 0
(;@43558 ;)                                    call 52
(;@4355a ;)                                  end
(;@4355b ;)                                  local.get 4
(;@4355d ;)                                  i32.load16_u offset=20
(;@43560 ;)                                  br_if 2 (;@13;)
(;@43562 ;)                                  local.get 1
(;@43564 ;)                                  i32.const 8
(;@43566 ;)                                  i32.add
(;@43567 ;)                                  local.set 1
(;@43569 ;)                                  local.get 4
(;@4356b ;)                                  i32.load offset=24
(;@4356e ;)                                  local.get 6
(;@43570 ;)                                  i32.add
(;@43571 ;)                                  local.set 6
(;@43573 ;)                                  local.get 2
(;@43575 ;)                                  i32.const 1
(;@43577 ;)                                  i32.sub
(;@43578 ;)                                  local.tee 2
(;@4357a ;)                                  br_if 0 (;@15;)
(;@4357c ;)                                end
(;@4357d ;)                                br 12 (;@2;)
(;@4357f ;)                              end
(;@43580 ;)                              loop ;; label = @14
(;@43582 ;)                                local.get 4
(;@43584 ;)                                i32.const 20
(;@43586 ;)                                i32.add
(;@43587 ;)                                local.tee 9
(;@43589 ;)                                local.get 1
(;@4358b ;)                                i32.const 8
(;@4358d ;)                                call 242308
(;@43591 ;)                                local.get 4
(;@43593 ;)                                i32.load offset=24
(;@43596 ;)                                local.tee 0
(;@43598 ;)                                i32.const 0
(;@4359a ;)                                i32.lt_s
(;@4359b ;)                                br_if 3 (;@11;)
(;@4359d ;)                                local.get 4
(;@4359f ;)                                i32.load offset=20
(;@435a2 ;)                                local.set 8
(;@435a4 ;)                                block ;; label = @15
(;@435a6 ;)                                  local.get 0
(;@435a8 ;)                                  if ;; label = @16
(;@435aa ;)                                    local.get 0
(;@435ac ;)                                    call 1272
(;@435af ;)                                    local.tee 7
(;@435b1 ;)                                    i32.eqz
(;@435b2 ;)                                    br_if 7 (;@9;)
(;@435b4 ;)                                    local.get 7
(;@435b6 ;)                                    local.get 8
(;@435b8 ;)                                    local.get 0
(;@435ba ;)                                    call 242308
(;@435be ;)                                    local.get 9
(;@435c0 ;)                                    i32.const 1
(;@435c2 ;)                                    local.get 7
(;@435c4 ;)                                    local.get 0
(;@435c6 ;)                                    call 52
(;@435c8 ;)                                    local.get 7
(;@435ca ;)                                    call 1273
(;@435cd ;)                                    br 1 (;@15;)
(;@435cf ;)                                  end
(;@435d0 ;)                                  i32.const 1
(;@435d2 ;)                                  local.get 8
(;@435d4 ;)                                  i32.const 0
(;@435d6 ;)                                  call 242308
(;@435da ;)                                  local.get 4
(;@435dc ;)                                  i32.const 20
(;@435de ;)                                  i32.add
(;@435df ;)                                  i32.const 1
(;@435e1 ;)                                  i32.const 1
(;@435e3 ;)                                  i32.const 0
(;@435e5 ;)                                  call 52
(;@435e7 ;)                                end
(;@435e8 ;)                                local.get 4
(;@435ea ;)                                i32.load16_u offset=20
(;@435ed ;)                                br_if 1 (;@13;)
(;@435ef ;)                                local.get 1
(;@435f1 ;)                                i32.const 8
(;@435f3 ;)                                i32.add
(;@435f4 ;)                                local.set 1
(;@435f6 ;)                                local.get 4
(;@435f8 ;)                                i32.load offset=24
(;@435fb ;)                                local.get 6
(;@435fd ;)                                i32.add
(;@435fe ;)                                local.set 6
(;@43600 ;)                                local.get 2
(;@43602 ;)                                i32.const 1
(;@43604 ;)                                i32.sub
(;@43605 ;)                                local.tee 2
(;@43607 ;)                                br_if 0 (;@14;)
(;@43609 ;)                              end
(;@4360a ;)                              br 11 (;@2;)
(;@4360c ;)                            end
(;@4360d ;)                            local.get 4
(;@4360f ;)                            i32.load16_u offset=22
(;@43612 ;)                            local.set 5
(;@43614 ;)                            br 11 (;@1;)
(;@43616 ;)                          end
(;@43617 ;)                          local.get 4
(;@43619 ;)                          i32.const 20
(;@4361b ;)                          i32.add
(;@4361c ;)                          local.get 0
(;@4361e ;)                          call 165
(;@43621 ;)                          local.get 4
(;@43623 ;)                          i32.load offset=20
(;@43626 ;)                          local.tee 8
(;@43628 ;)                          i32.eqz
(;@43629 ;)                          br_if 3 (;@8;)
(;@4362b ;)                          local.get 4
(;@4362d ;)                          i32.load offset=28
(;@43630 ;)                          local.tee 7
(;@43632 ;)                          i32.load offset=16
(;@43635 ;)                          local.set 9
(;@43637 ;)                          local.get 7
(;@43639 ;)                          i32.load16_u offset=24
(;@4363c ;)                          i32.const 1
(;@4363e ;)                          i32.and
(;@4363f ;)                          local.tee 11
(;@43641 ;)                          i32.eqz
(;@43642 ;)                          if ;; label = @12
(;@43644 ;)                            local.get 7
(;@43646 ;)                            i32.load offset=20
(;@43649 ;)                            local.set 0
(;@4364b ;)                            br 6 (;@6;)
(;@4364d ;)                          end
(;@4364e ;)                          i32.const 0
(;@43650 ;)                          i32.const 0
(;@43652 ;)                          i32.const 1
(;@43654 ;)                          i32.atomic.rmw8.cmpxchg_u offset=1121073
(;@4365a ;)                          if ;; label = @12
(;@4365c ;)                            i32.const 1121073
(;@43661 ;)                            call 44
(;@43663 ;)                          end
(;@43664 ;)                          local.get 4
(;@43666 ;)                          i32.const 20
(;@43668 ;)                          i32.add
(;@43669 ;)                          local.get 9
(;@4366b ;)                          call 132
(;@4366e ;)                          local.get 4
(;@43670 ;)                          i32.load offset=20
(;@43673 ;)                          local.tee 5
(;@43675 ;)                          i32.eqz
(;@43676 ;)                          br_if 4 (;@7;)
(;@43678 ;)                          i32.const 0
(;@4367a ;)                          local.set 0
(;@4367c ;)                          local.get 4
(;@4367e ;)                          i32.load offset=28
(;@43681 ;)                          local.tee 6
(;@43683 ;)                          i32.load
(;@43686 ;)                          i32.const 1
(;@43688 ;)                          i32.ne
(;@43689 ;)                          if ;; label = @12
(;@4368b ;)                            local.get 6
(;@4368d ;)                            i32.load offset=12
(;@43690 ;)                            local.set 0
(;@43692 ;)                          end
(;@43693 ;)                          local.get 5
(;@43695 ;)                          i32.const 4
(;@43697 ;)                          i32.atomic.rmw.sub
(;@4369b ;)                          i32.const 6
(;@4369d ;)                          i32.eq
(;@4369e ;)                          if ;; label = @12
(;@436a0 ;)                            local.get 5
(;@436a2 ;)                            call 133
(;@436a5 ;)                          end
(;@436a6 ;)                          i32.const 1121073
(;@436ab ;)                          local.set 6
(;@436ad ;)                          br 5 (;@6;)
(;@436af ;)                        end
(;@436b0 ;)                        call 92
(;@436b2 ;)                        unreachable
(;@436b3 ;)                      end
(;@436b4 ;)                      i32.const 1
(;@436b6 ;)                      local.get 0
(;@436b8 ;)                      call 56
(;@436ba ;)                      unreachable
(;@436bb ;)                    end
(;@436bc ;)                    i32.const 1
(;@436be ;)                    local.get 0
(;@436c0 ;)                    call 56
(;@436c2 ;)                    unreachable
(;@436c3 ;)                  end
(;@436c4 ;)                  i32.const 8
(;@436c6 ;)                  local.set 5
(;@436c8 ;)                  br 6 (;@1;)
(;@436ca ;)                end
(;@436cb ;)                i32.const 1121073
(;@436d0 ;)                local.set 6
(;@436d2 ;)                i32.const 8
(;@436d4 ;)                local.set 5
(;@436d6 ;)                br 1 (;@5;)
(;@436d8 ;)              end
(;@436d9 ;)              local.get 2
(;@436db ;)              i32.eqz
(;@436dc ;)              if ;; label = @6
(;@436de ;)                i32.const 0
(;@436e0 ;)                local.set 5
(;@436e2 ;)                br 2 (;@4;)
(;@436e4 ;)              end
(;@436e5 ;)              i32.const 0
(;@436e7 ;)              local.set 5
(;@436e9 ;)              block (result i32) ;; label = @6
(;@436eb ;)                loop ;; label = @7
(;@436ed ;)                  block ;; label = @8
(;@436ef ;)                    local.get 4
(;@436f1 ;)                    i32.const 20
(;@436f3 ;)                    i32.add
(;@436f4 ;)                    local.tee 10
(;@436f6 ;)                    local.get 1
(;@436f8 ;)                    i32.const 8
(;@436fa ;)                    call 242308
(;@436fe ;)                    local.get 4
(;@43700 ;)                    i32.load offset=24
(;@43703 ;)                    local.set 12
(;@43705 ;)                    local.get 4
(;@43707 ;)                    local.get 4
(;@43709 ;)                    i32.load offset=20
(;@4370c ;)                    i32.store
(;@4370f ;)                    local.get 4
(;@43711 ;)                    local.get 12
(;@43713 ;)                    i32.store offset=4
(;@43716 ;)                    local.get 4
(;@43718 ;)                    local.get 0
(;@4371a ;)                    i32.store offset=8
(;@4371d ;)                    local.get 4
(;@4371f ;)                    local.get 4
(;@43721 ;)                    i32.store offset=28
(;@43724 ;)                    local.get 4
(;@43726 ;)                    local.get 4
(;@43728 ;)                    i32.const 4
(;@4372a ;)                    i32.add
(;@4372b ;)                    i32.store offset=24
(;@4372e ;)                    local.get 4
(;@43730 ;)                    local.get 4
(;@43732 ;)                    i32.const 8
(;@43734 ;)                    i32.add
(;@43735 ;)                    i32.store offset=20
(;@43738 ;)                    local.get 4
(;@4373a ;)                    i32.const 12
(;@4373c ;)                    i32.add
(;@4373d ;)                    local.get 9
(;@4373f ;)                    local.get 10
(;@43741 ;)                    call 128
(;@43744 ;)                    local.get 4
(;@43746 ;)                    i32.load16_u offset=12
(;@43749 ;)                    local.tee 10
(;@4374b ;)                    i32.const 2
(;@4374d ;)                    i32.eq
(;@4374e ;)                    br_if 0 (;@8;)
(;@43750 ;)                    local.get 10
(;@43752 ;)                    i32.const 1
(;@43754 ;)                    i32.and
(;@43755 ;)                    if ;; label = @9
(;@43757 ;)                      local.get 4
(;@43759 ;)                      i32.load16_u offset=14
(;@4375c ;)                      br 3 (;@6;)
(;@4375e ;)                    end
(;@4375f ;)                    local.get 1
(;@43761 ;)                    i32.const 8
(;@43763 ;)                    i32.add
(;@43764 ;)                    local.set 1
(;@43766 ;)                    local.get 4
(;@43768 ;)                    i32.load offset=16
(;@4376b ;)                    local.tee 10
(;@4376d ;)                    local.get 0
(;@4376f ;)                    i32.add
(;@43770 ;)                    local.set 0
(;@43772 ;)                    local.get 5
(;@43774 ;)                    local.get 10
(;@43776 ;)                    i32.add
(;@43777 ;)                    local.set 5
(;@43779 ;)                    local.get 2
(;@4377b ;)                    i32.const 1
(;@4377d ;)                    i32.sub
(;@4377e ;)                    local.tee 2
(;@43780 ;)                    br_if 1 (;@7;)
(;@43782 ;)                    br 4 (;@4;)
(;@43784 ;)                  end
(;@43785 ;)                end
(;@43786 ;)                i32.const 8
(;@43788 ;)              end
(;@43789 ;)              local.set 5
(;@4378b ;)              local.get 11
(;@4378d ;)              i32.eqz
(;@4378e ;)              br_if 2 (;@3;)
(;@43790 ;)            end
(;@43791 ;)            local.get 6
(;@43793 ;)            i32.const 1
(;@43795 ;)            i32.const 0
(;@43797 ;)            i32.atomic.rmw8.cmpxchg_u
(;@4379b ;)            i32.const 1
(;@4379d ;)            i32.eq
(;@4379e ;)            br_if 1 (;@3;)
(;@437a0 ;)            local.get 6
(;@437a2 ;)            call 47
(;@437a4 ;)            br 1 (;@3;)
(;@437a6 ;)          end
(;@437a7 ;)          local.get 7
(;@437a9 ;)          local.get 0
(;@437ab ;)          i32.store offset=20
(;@437ae ;)          local.get 4
(;@437b0 ;)          local.get 5
(;@437b2 ;)          i32.store offset=20
(;@437b5 ;)          local.get 3
(;@437b7 ;)          local.get 4
(;@437b9 ;)          i32.const 20
(;@437bb ;)          i32.add
(;@437bc ;)          i32.const 4
(;@437be ;)          call 242314
(;@437c2 ;)          block ;; label = @4
(;@437c4 ;)            local.get 11
(;@437c6 ;)            i32.eqz
(;@437c7 ;)            br_if 0 (;@4;)
(;@437c9 ;)            local.get 6
(;@437cb ;)            i32.const 1
(;@437cd ;)            i32.const 0
(;@437cf ;)            i32.atomic.rmw8.cmpxchg_u
(;@437d3 ;)            i32.const 1
(;@437d5 ;)            i32.eq
(;@437d6 ;)            br_if 0 (;@4;)
(;@437d8 ;)            local.get 6
(;@437da ;)            call 47
(;@437dc ;)          end
(;@437dd ;)          i32.const 0
(;@437df ;)          local.set 5
(;@437e1 ;)        end
(;@437e2 ;)        local.get 8
(;@437e4 ;)        i32.const -4
(;@437e6 ;)        i32.const 0
(;@437e8 ;)        i32.atomic.rmw.cmpxchg
(;@437ec ;)        i32.const -4
(;@437ee ;)        i32.eq
(;@437ef ;)        br_if 1 (;@1;)
(;@437f1 ;)        local.get 8
(;@437f3 ;)        call 124
(;@437f5 ;)        br 1 (;@1;)
(;@437f7 ;)      end
(;@437f8 ;)      local.get 4
(;@437fa ;)      local.get 6
(;@437fc ;)      i32.store offset=20
(;@437ff ;)      local.get 3
(;@43801 ;)      local.get 4
(;@43803 ;)      i32.const 20
(;@43805 ;)      i32.add
(;@43806 ;)      i32.const 4
(;@43808 ;)      call 242314
(;@4380c ;)    end
(;@4380d ;)    local.get 4
(;@4380f ;)    i32.const 32
(;@43811 ;)    i32.add
(;@43812 ;)    global.set 0
(;@43814 ;)    local.get 5
(;@43816 ;)    i32.const 65535
(;@4381a ;)    i32.and
(;@4381b ;)  )
(;@43871 ;)  (func (;690;) (type 1) (param i32)
(;@43872 ;)    i32.const 1121820
(;@43877 ;)    local.get 0
(;@43879 ;)    i32.atomic.store
(;@4387d ;)    i32.const 999
(;@43880 ;)    global.set 9
(;@43882 ;)  )
