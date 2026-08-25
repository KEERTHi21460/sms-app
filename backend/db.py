import os
import mysql.connector
from mysql.connector import Error
from dotenv import load_dotenv
load_dotenv()


def get_connection():
    return mysql.connector.connect(
        
            host=os.getenv("DB_HOST", "localhost"),
            user=os.getenv("DB_USER", "root"),
            password=os.getenv("DB_PASSWORD", ""),
            database=os.getenv("DB_NAME", "sms_app"),
            port=int(os.getenv("DB_PORT", "3306"))
        )
def run_query(query, params=None, fetchone=False, fetchall=False):
    connection = get_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(query, params or ())

        if fetchone:
            return cursor.fetchone()

        if fetchall:
            return cursor.fetchall()

        connection.commit()

        return {
            "rowcount": cursor.rowcount
        }

    finally:
        cursor.close()
        connection.close()