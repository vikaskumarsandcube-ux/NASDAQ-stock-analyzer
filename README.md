# lit-app
prerequisites:
dependencies to be installed:
    "frappe-charts"
    "lit"

description
//Nasdaq assessment

This project is built using litElement library to show the stock prices based on selected date range and selected stocks

#Steps
1- Users uploads the csv file containing list of stocks id, low, high, closing price and date
2- readFileData method reads the file data and coverts into array of objects
3- Users selects the date range from data input(start date and end date) and the stock options from the drop down
4- After the valid date range is selected, user clicks on search button(handleSearch is called)
5- Data gets displayed containing, stock-id, opening price, closing price and return
6- Once the data is displayed in table, Graph gets displayed showing price difference based on date range for selected stocks

Note: Stockid should not be comma separated
eg csv data format:
7458, 6855.13, 6806.87, 6846.61, 11-11-2025




