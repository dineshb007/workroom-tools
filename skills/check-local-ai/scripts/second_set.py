"""A separate synthetic test set. Preserve all decisions before collecting answers."""
CASES=[
 ('Could I reserve a twin room for the 18th?', 'Bookings'),
 ('I left for breakfast. Would you tidy the suite while I am out?', 'Housekeeping'),
 ('The shower drain is blocked and water is pooling on the floor.', 'Maintenance'),
 ('Could somebody come upstairs?', 'Review'),
 ('Our curtains will not close. The track has come off.', 'Maintenance'),
 ('Please send another blanket and two pillows.', 'Housekeeping'),
 ('Please cancel the second night and repair our television.', 'Review'),
 ('There are three of us now. Can you add a guest to my stay?', 'Bookings'),
 ('My door lock has stopped working.', 'Maintenance'),
 ('Please remove the empty bottles from the desk.', 'Housekeeping'),
 ('I would like to talk to somebody about last night.', 'Review'),
 ('I booked two rooms but only need one. Please cancel the other.', 'Bookings'),
 ('Our room is quiet. Please bring some fresh bath mats.', 'Housekeeping'),
 ('I need to check something before I leave.', 'Review'),
 ('How much would it cost to stay until Tuesday instead?', 'Bookings'),
 ('The wall socket beside the bed has no power.', 'Maintenance'),
 ('We ran out of shampoo. Could you send up some more?', 'Housekeeping'),
 ('Can you confirm the check-in date on my reservation?', 'Bookings'),
 ('Please empty our bin and look at the broken fridge.', 'Review'),
 ('Our balcony window is stuck open.', 'Maintenance'),
]
GUIDE={
 'Bookings':'new stays, price enquiries, changes or cancellations',
 'Housekeeping':'cleaning the room, linens, supplies or waste',
 'Maintenance':'a physical fault, damaged fittings or broken equipment',
 'Review':'unclear, outside the list, or more than one team needed'
}
def explained(message,labels):
 return ('Route one hotel request to a team. Use these team descriptions.\n'+
         '\n'.join(k+' = '+GUIDE[k] for k in labels)+
         '\nReply as JSON with one key called team.\nRequest: '+message)
