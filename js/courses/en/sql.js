/* Codo — cours SQL, version anglaise. Mêmes identifiants, mêmes étapes et même ordre que
   js/courses/sql.js. Les requêtes s'exécutent sur la base d'exemple anglaise (runtimes.js) :
   products, customers, orders. */
Codo.courses.register({
  id: "sql",
  title: "SQL",
  badge: "SQL",
  color: "#2bc5a4",
  ink: "#062a22",
  lang: "sql",
  level: "Beginner",
  tagline: "Query databases like an analyst.",
  chapters: [
    {
      id: "interroger",
      title: "Querying a table",
      desc: "Read, filter and sort data.",
      lessons: [
        {
          id: "select",
          title: "Read a table with SELECT",
          desc: "Your first queries.",
          steps: [
            { t: "learn", md: "A **database** stores information in **tables**, made up of columns and rows. In this course, you explore the database of a small online store, with three tables: `products`, `customers` and `orders`.\n\n`SELECT` chooses the columns to read, `FROM` names the table.", code: `SELECT name, price FROM products;`, run: true },
            { t: "learn", md: "The asterisk `*` selects **all** the columns.", code: `SELECT * FROM customers;`, run: true, tip: "SQL keywords are often written in capital letters to make them easier to spot, but `select` works too." },
            { t: "choice", q: "Which query displays each customer's first name and city?", options: ["SELECT first_name, city FROM customers;", "SELECT customers FROM first_name, city;", "GET first_name, city FROM customers;"], answer: 0, mono: true },
            { t: "fill", q: "Complete the query to read all the columns of the products table.", code: `⟦SELECT⟧ ⟦*⟧ FROM products;`, extra: ["ALL", "GET", "TABLE"] },
            { t: "choice", q: "How many rows does `SELECT * FROM customers;` return?", options: ["6", "4", "1"], answer: 0, explain: "The `customers` table contains 6 customers and the query has no filter, so it returns them all." },
            { t: "type", q: "Complete the query with the keyword that names the table.", code: `SELECT name ⟦FROM⟧ products;`, ci: true },
            { t: "code", md: "Display the **name**, **category** and **stock** of all the products, in that order.", start: `SELECT \n`, solution: `SELECT name, category, stock FROM products;` },
          ],
        },
        {
          id: "where",
          title: "Filter with WHERE",
          desc: "Keep only the rows you need.",
          steps: [
            { t: "learn", md: "`WHERE` keeps only the rows that meet a condition.", code: `SELECT name, price FROM products WHERE price < 30;`, run: true },
            { t: "learn", md: "Text is written between **single quotes**. To test for equality, SQL uses a single `=` sign.", code: `SELECT first_name FROM customers WHERE city = 'Paris';`, run: true },
            { t: "choice", q: "Which query finds the products that are out of stock?", options: ["SELECT name FROM products WHERE stock = 0;", "SELECT name FROM products IF stock = 0;", "SELECT name WHERE stock = 0 FROM products;"], answer: 0, mono: true },
            { t: "learn", md: "`AND` requires both conditions to be true, `OR` requires at least one of them.", code: `SELECT name, price FROM products\nWHERE category = 'Computers' AND price > 40;`, run: true },
            { t: "fill", q: "Find the customers who live in London.", code: `SELECT first_name FROM customers ⟦WHERE⟧ city ⟦=⟧ 'London';`, extra: ["IF", "==", "HAVING"] },
            { t: "choice", q: "The customers are 24, 31, 19, 42, 27 and 35 years old. How many rows does this query return?", code: `SELECT first_name FROM customers WHERE age < 25;`, options: ["2", "1", "3"], answer: 0 },
            { t: "code", md: "Display the **name** and **price** of the products in the `'Stationery'` category.", start: `SELECT name, price FROM products\n`, solution: `SELECT name, price FROM products WHERE category = 'Stationery';`, tests: [{ re: /\bwhere\b/i, msg: "Filter the rows with WHERE." }] },
          ],
        },
        {
          id: "trier",
          title: "Sort and limit",
          desc: "ORDER BY, LIMIT and DISTINCT.",
          steps: [
            { t: "learn", md: "`ORDER BY` sorts the results. The order is ascending by default (`ASC`); add `DESC` for descending order.", code: `SELECT first_name, age FROM customers ORDER BY age;`, run: true },
            { t: "learn", md: "`LIMIT` keeps only the first rows. Combined with `ORDER BY`, it gives you a ranking.", code: `SELECT name, price FROM products\nORDER BY price DESC\nLIMIT 3;`, run: true },
            { t: "choice", q: "Which query displays the **cheapest** product?", options: ["SELECT name FROM products ORDER BY price LIMIT 1;", "SELECT name FROM products ORDER BY price DESC LIMIT 1;", "SELECT name FROM products LIMIT 1;"], answer: 0, mono: true },
            { t: "fill", q: "Sort the customers from oldest to youngest.", code: `SELECT first_name FROM customers ⟦ORDER BY⟧ age ⟦DESC⟧;`, extra: ["SORT", "ASC", "GROUP BY"] },
            { t: "learn", md: "`DISTINCT` removes duplicates.", code: `SELECT DISTINCT city FROM customers;`, run: true },
            { t: "order", q: "Put the clauses of the query in the right order.", lines: ["SELECT name, price", "FROM products", "WHERE stock > 0", "ORDER BY price DESC", "LIMIT 5;"] },
            { t: "code", md: "Display the **first name** and **age** of the **3 youngest customers**, from youngest to oldest.", start: "", solution: `SELECT first_name, age FROM customers ORDER BY age LIMIT 3;`, tests: [{ re: /order\s+by/i, msg: "Sort with ORDER BY." }, { re: /\blimit\b/i, msg: "Keep 3 rows with LIMIT." }] },
          ],
        },
      ],
    },
    {
      id: "analyser",
      title: "Analyzing data",
      desc: "Count, add up, group and join tables.",
      lessons: [
        {
          id: "agregats",
          title: "Count and calculate",
          desc: "COUNT, SUM, AVG, MIN and MAX.",
          steps: [
            { t: "learn", md: "**Aggregate functions** summarize several rows into a single value. `COUNT(*)` counts the rows.", code: `SELECT COUNT(*) FROM products;`, run: true },
            { t: "learn", md: "`SUM()` adds up, `AVG()` calculates the average, `MIN()` and `MAX()` find the lowest and highest values. `AS` gives the result column a readable name.", code: `SELECT MIN(price) AS cheapest,\n       MAX(price) AS most_expensive,\n       SUM(stock) AS total_stock\nFROM products;`, run: true },
            { t: "choice", q: "Lea and Hugo are the only customers in London. What does this query return?", code: `SELECT COUNT(*) FROM customers WHERE city = 'London';`, options: ["2", "1", "London"], answer: 0 },
            { t: "fill", q: "Calculate the average age of the customers.", code: `SELECT ⟦AVG⟧(age) FROM customers;`, extra: ["SUM", "MEAN", "COUNT"] },
            { t: "learn", md: "`ROUND()` rounds a number. Here, the average age with one decimal place.", code: `SELECT ROUND(AVG(age), 1) AS average_age FROM customers;`, run: true },
            { t: "code", md: "Count the **number of orders** recorded in the `orders` table.", start: "", solution: `SELECT COUNT(*) FROM orders;`, tests: [{ re: /count\s*\(/i, msg: "Use COUNT()." }] },
          ],
        },
        {
          id: "group-by",
          title: "Group with GROUP BY",
          desc: "One result per group.",
          steps: [
            { t: "learn", md: "`GROUP BY` forms groups of rows that share the same value, then applies the aggregate function to **each group**.", code: `SELECT category, COUNT(*) AS total\nFROM products\nGROUP BY category;`, run: true },
            { t: "learn", md: "You can sort the groups and calculate other aggregates.", code: `SELECT category, ROUND(AVG(price), 2) AS average_price\nFROM products\nGROUP BY category\nORDER BY average_price DESC;`, run: true },
            { t: "choice", q: "The customers live in 4 different cities. How many rows does this query return?", code: `SELECT city, COUNT(*) FROM customers GROUP BY city;`, options: ["4: one per city", "6: one per customer", "1: the total"], answer: 0 },
            { t: "fill", q: "Count the customers in each city.", code: `SELECT city, ⟦COUNT⟧(*) FROM customers ⟦GROUP BY⟧ city;`, extra: ["SUM", "ORDER BY", "DISTINCT"] },
            { t: "learn", md: "`HAVING` filters the **groups**, after grouping. `WHERE`, on the other hand, filters the rows beforehand.", code: `SELECT category, SUM(stock) AS total_stock\nFROM products\nGROUP BY category\nHAVING SUM(stock) > 50;`, run: true },
            { t: "code", md: "For each **category**, display the **total stock** (the sum of the stocks), from largest to smallest.", start: "", solution: `SELECT category, SUM(stock) AS total_stock\nFROM products\nGROUP BY category\nORDER BY total_stock DESC;`, tests: [{ re: /group\s+by/i, msg: "Group with GROUP BY." }] },
          ],
        },
        {
          id: "jointures",
          title: "Connect tables with JOIN",
          desc: "Combine orders, customers and products.",
          steps: [
            { t: "learn", md: "The `orders` table doesn't contain the customer's first name, only their number: `customer_id`. To connect the two tables, you use `JOIN … ON` and say which columns match.", code: `SELECT orders.id, customers.first_name, orders.date\nFROM orders\nJOIN customers ON customers.id = orders.customer_id;`, run: true },
            { t: "learn", md: "You can give each table a short **alias** and chain several joins.", code: `SELECT c.first_name, p.name, o.quantity\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nJOIN products p ON p.id = o.product_id\nWHERE c.first_name = 'Lea';`, run: true },
            { t: "choice", q: "In `JOIN customers ON customers.id = orders.customer_id`, what is `ON` for?", options: ["Saying which columns connect the two tables", "Sorting the result", "Keeping only some of the customers"], answer: 0 },
            { t: "fill", q: "Connect the orders to the products.", code: `SELECT p.name, o.quantity\nFROM orders o\n⟦JOIN⟧ products p ⟦ON⟧ p.id = o.product_id;`, extra: ["WITH", "WHERE", "AND"] },
            { t: "learn", md: "Joins and `GROUP BY` make a great team: here is the number of orders per customer.", code: `SELECT c.first_name, COUNT(*) AS order_count\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nGROUP BY c.first_name\nORDER BY order_count DESC;`, run: true },
            { t: "code", md: "Display the **name of each product ordered** and the **total quantity sold** (sum of the quantities), from best-selling to least-selling.", start: `SELECT p.name, SUM(o.quantity) AS sold\nFROM orders o\n`, solution: `SELECT p.name, SUM(o.quantity) AS sold\nFROM orders o\nJOIN products p ON p.id = o.product_id\nGROUP BY p.name\nORDER BY sold DESC;`, ordered: false, tests: [{ re: /\bjoin\b/i, msg: "Connect the tables with JOIN." }, { re: /group\s+by/i, msg: "Group with GROUP BY." }] },
          ],
        },
      ],
    },
  ],
}, "en");
