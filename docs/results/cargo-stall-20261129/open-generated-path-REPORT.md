# Generated path review and deliberate pinned behavior exception

2026-12-02 JST parent2e0f277d; no runtime changes in this step. CI46874643155 continues f42fc161 mergedbuild, latestobserved12min. Do not launchduplicate.

Expanded differentialfixture to180 combinations from6firstcomponents x6second x5third underO_CREAT. ComparedpinnedLFSopen vsactualcoherenthelper andcheckedfailedcandidateopensleaveinodecountunchanged.

Observed firstfailure /file/file: pinnedimplementationreturnsOk(newinode) despiteparentbeingregularfile. Itsparentlinkclosuredoesnothingbutpath_openstillreturnssuccess; resultisunlinkedorphan. CandidatecorrectlyreturnsNOTDIRandremovesunpublishedcandidate. Retainedfailurelog open-generated-path-tests.log. DeliberatelydidNOTreplicatepinneddefect. ExceptiontestrequiresALL: candidateNOTDIR,pinnedsuccess,exactlyoneextrainodeinpinnedfixture,publicpathlookupNone. Allothercasesrequireequivalenterrors/contents. Noerrormaskingoutsideboundedfixture.

22helpertestspass incl180generatedcases andprevious72explicitpath/flagcases; logsopen-generated-path-final-tests.log then strengthenedopen-generated-path-orphan-tests.log. Exactcommand cargo test --locked --manifest-path verification/cargo-stall-regressions/Cargo.toml; rustfmt --edition2024 verification/cargo-stall-regressions/src/file_ops_tests.rs. Thisisnativefixtureevidenceonly,nobrowser/rights/UTF8/concurrencyproof. PinnedWVLreadonly,public/defaultunchanged. RunningCIdoesnotincludeedgetest/fixcommits; sourceidentitymustremainf42fc161.
