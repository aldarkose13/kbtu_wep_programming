"""Server-side admin commands. Nothing here has a password in it.

Make the first admin (the account must already exist; sign up in the app first):
    docker compose exec backend python manage.py set-role <username> admin

List accounts and their roles:
    docker compose exec backend python manage.py list-users
"""
import argparse
import sys

from sqlalchemy import select

from orm.database import SessionLocal
from orm.models import User

ROLES = ("guest", "organizer", "admin")


def set_role(username: str, role: str) -> int:
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == username.strip().lower()))
        if user is None:
            print(f"No user named '{username}'. Sign up in the app first.", file=sys.stderr)
            return 1
        user.role = role
        db.commit()
        print(f"{user.username} is now {role}")
    return 0


def list_users() -> int:
    with SessionLocal() as db:
        for user in db.scalars(select(User).order_by(User.id)):
            print(f"{user.id:>5}  {user.role:<10} {user.username}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    role_cmd = commands.add_parser("set-role", help="change a user's role")
    role_cmd.add_argument("username")
    role_cmd.add_argument("role", choices=ROLES)
    commands.add_parser("list-users", help="list accounts and roles")
    args = parser.parse_args()
    if args.command == "set-role":
        return set_role(args.username, args.role)
    return list_users()


if __name__ == "__main__":
    sys.exit(main())
