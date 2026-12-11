# Role permission matrix (planned, enforced from Phase 2 onward)

| Capability | Super Admin | Barangay Admin | Barangay Official | SK Admin | SK Official | Content Editor |
|---|---|---|---|---|---|---|
| Approve accounts / manage roles | Yes | No | No | No | No | No |
| Global website settings | Yes | No | No | No | No | No |
| Barangay content publish / approve | Yes | Yes | No | No | No | No |
| Barangay content draft | Yes | Yes | Assigned/own | No | No | Assigned/own |
| SK content publish / approve | Yes | No | No | Yes | No | No |
| SK content draft | Yes | No | No | Yes | Assigned/own | Assigned/own |
| Tournament management | Yes | No | No | Yes | Assigned only | No |
| Submit match results | Yes | No | No | Yes | Assigned only | No |
| Gallery / video links | Yes | Barangay scope | Assigned/own | SK scope | Assigned/own | Assigned/own |
| Contact inquiries | Yes | Barangay scope | No | No | No | No |
| System maintenance / audit logs | Yes | No | No | No | No | No |

Rules: permissions are scoped by ownership, module assignment and barangay/SK domain. Draft authors cannot self-approve. All access is checked server-side and in RLS. A user's requested signup role is not their granted role.
