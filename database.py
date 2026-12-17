from contextlib import contextmanager
from typing import Iterator

import mysql.connector
from mysql.connector import MySQLConnection

from config import Config


def get_db_connection() -> MySQLConnection:
    return mysql.connector.connect(
        host=Config.MYSQL_HOST,
        port=Config.MYSQL_PORT,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DATABASE,
    )


@contextmanager
def db_connection() -> Iterator[MySQLConnection]:
    connection = get_db_connection()
    try:
        yield connection
    finally:
        connection.close()
