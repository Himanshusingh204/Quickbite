# Use cases and models

## Use cases

```mermaid
flowchart LR
  Guest([Guest])
  Staff([Staff])
  Manager([Manager])
  Owner([Owner])
  Guest --> U1(Browse and filter menu)
  Guest --> U2(Request a table)
  Guest --> U3(Order from the table)
  Guest --> U4(Rate a paid order)
  Guest --> U11(Follow food and keep the receipt)
  Staff --> U5(Run orders and bills)
  Staff --> U6(Handle requests and messages)
  Staff --> U7(Mark sold out, update stock)
  Manager --> U8(Edit dishes and settings)
  Manager --> U9(Record sales and expenses)
  Owner --> U10(Manage team, audit, backup)
```

A manager can do everything staff can; the owner can do everything a manager can.

## Modules

```mermaid
classDiagram
  class Server { routes() requirePermission() }
  class AuthDB { users() sessions() bookings() messages() log() }
  class MenuDB { list() save() settings() }
  class OrderDB { addOrder() setStatus() tables() summary() }
  class ErpDB { inventory() expenses() sales() }
  Server --> AuthDB
  Server --> MenuDB
  Server --> OrderDB
  Server --> ErpDB
```

## Site map

```mermaid
flowchart TB
  Home --> Menu --> Dish
  Menu --> Cuisine
  Home --> Contact
  Home --> About
  Home --> Gallery
  Home --> HowToOrder[How to order] --> Order
  Home --> Help[Help: FAQ, allergens, groups, policies, credits]
  Home --> Admin[/admin dashboard/]
```
