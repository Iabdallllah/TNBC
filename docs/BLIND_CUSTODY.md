# Blind Custody Procedure

> **Scope:** `v1.0-paper`
> **Status:** Phase 4 operating procedure. `BLIND_MODE=ON`.

---

## 1. What is sealed

`private_sealed/` contains, at minimum:

| Artefact | Purpose | May be public? |
|---|---|---|
| `predictions.json` | Explicit study-panel predictions | Never before unblinding |
| `nonce.txt` | 256-bit nonce, hex encoded | Never before unblinding |
| `model.cbm` | Trained CatBoost weights | Never before unblinding |
| `model_bundle.joblib` | Cell preprocessor and feature metadata | Never before unblinding |
| `sealing_metadata.json` | Skipped compounds/cell lines and seal notes | Never before unblinding |

The public commitment is `data/public/sealed_manifest.json`. It contains only hashes, the canonicalization identifier, the seal timestamp, the model version, the feature-snapshot hash, the study ID, and the prediction count.

---

## 2. Custody roles

| Role | Holder | Responsibility |
|---|---|---|
| Principal Investigator / lead computational researcher | Working copy of `private_sealed/` | Generate the seal, operate the reveal, maintain the model. |
| Academic supervisor | Encrypted backup copy | Independent recovery, scientific approval of unblinding. |
| Wet-lab team | No sealed access | Delivers MTT results only. |
| Peer reviewers / public | No sealed access | See only the manifest and hidden cells. |

This matches the adopted threat model: blinding protects against wet-lab operators, peer reviewers, and public viewers. The Principal Investigator and supervisor retain privileged access for custody, verification, and recovery.

---

## 3. Encrypted backup

1. Create a compressed archive of `private_sealed/` without following external links.
2. Encrypt it to the supervisor's public key using an approved local tool (`age` or GPG; tool choice is `TBD`).
3. Transfer the encrypted archive over an authenticated channel.
4. Store it offline or in the supervisor's encrypted institutional storage.
5. Record only the archive hash, date, and custodian in a custody log. Never record the nonce, prediction values, or decryption key in the log.

The lead researcher keeps the working copy on an encrypted disk. A plaintext copy must never be placed in cloud sync, email, chat, or a public repository.

---

## 4. Restore verification drill

Run before submission and after any custody change:

1. On an isolated machine, decrypt the supervisor's archive with the supervisor present.
2. Compare the restored file hashes with the custody record.
3. Confirm `nonce.txt` is 64 hex characters.
4. Recompute the commitment using the restored `predictions.json`, nonce, and `model.cbm`.
5. Compare with the public `sealed_manifest.json`.
6. Print only `VERIFIED` or a mismatch category; never print the nonce or prediction values.
7. Delete the temporary plaintext copy securely after the drill.

A failed drill blocks unblinding until the custody copies are reconciled.

---

## 5. Unblinding gate

Unblinding is a two-person action:

1. Wet-lab results are delivered and validated.
2. The maintainer opens a PR that moves the sealed payload to the reveal location, sets `BLIND_MODE=OFF`, and adds an `UNBLIND_RECORD.md` with the reason, timestamp, and hashes.
3. CI runs `validate_wetlab.py`, `verify_commitment.py`, the blind audit, and pytest.
4. The academic supervisor approves the GitHub Environment `production-unblind` with Required Reviewers and 2FA.
5. Repository administrators must not bypass environment protection.
6. Merge creates the annotated tag `v1.0-paper-unblinded`.
7. The immutable `v1.0-paper` deployment alias is updated only through the approved workflow.
8. The HF Space and weights become public in a separate approved step.
9. The final Zenodo DOI is published.

No single person may approve and execute the unblinding alone.

---

## 6. Emergency and recovery

- If the lead researcher is unavailable, the supervisor restores the encrypted backup and performs the reveal with a second reviewer.
- If both copies are unavailable, the commitment cannot be revealed. The public hash remains evidence that a payload existed, but the paper must not claim a revealed result.
- If a copy is lost, rotate custody, record the incident, and re-run the restore drill.
- If sealed material leaks, preserve evidence, notify the supervisor, and decide between disclosure, re-sealing, or retraction. Do not silently change the manifest.

---

## 7. Prohibited actions

- Committing `private_sealed/` to Git.
- Uploading sealed files to a public HF Space.
- Including sealed files in the pre-unblinding Zenodo deposit.
- Logging the nonce, prediction values, or SMILES.
- Sending sealed files over chat or email in plaintext.
- Editing `sealed_manifest.json` after tagging.
- Flipping `BLIND_MODE=OFF` without the environment approval.
